import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  captureFullPageTiles,
  capturePageRectTiles,
  createCapturedFullPageTile,
  createFullPageMetrics,
  createFullPageTilePlan,
  createPageRectTilePlan,
  getFullPageBounds,
  readFullPageMetrics,
  type FullPageMetrics
} from "../../../src/content/overlay/full-page-capture";
import { rectFromEdges } from "../../../src/shared/rect";
import {
  getStitchOutputPixelPlan,
  MAX_CAPTURE_AREA,
  MAX_CAPTURE_DIMENSION
} from "../../../src/shared/stitch-image";

describe("tile capture quota", () => {
  const quota = new Error("This request exceeds the MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND quota.");

  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function setup() {
    let y = 0;
    const controller = new AbortController();
    const captureVisibleTab = vi.fn(async () => String(y));
    const setOverlayHidden = vi.fn();
    const scrollTo = (_x: number, top: number) => { y = top; };
    const readMetrics = () => createFullPageMetrics({
      viewportWidth: 300, viewportHeight: 400, scrollHeight: 800, scrollY: y
    });
    const start = () => captureFullPageTiles({
      signal: controller.signal, readMetrics, scrollTo, setOverlayHidden,
      waitForPaint: async () => {}, captureVisibleTab
    });
    return { controller, captureVisibleTab, setOverlayHidden, scrollTo, readMetrics, start };
  }

  it("retries just the rejected tile after a quota window without revealing the overlay", async () => {
    const t = setup();
    t.captureVisibleTab.mockResolvedValueOnce("first").mockRejectedValueOnce(quota);
    const result = t.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.captureVisibleTab).toHaveBeenCalledTimes(2);
    expect(t.setOverlayHidden).toHaveBeenLastCalledWith(true);
    expect(t.readMetrics().scrollY).toBe(400);
    await vi.runAllTimersAsync();
    expect((await result).tiles.map(tile => tile.dataUrl)).toEqual(["first", "400"]);
    expect(t.captureVisibleTab).toHaveBeenCalledTimes(3);
    expect(t.setOverlayHidden).toHaveBeenLastCalledWith(false);
    expect(t.readMetrics().scrollY).toBe(0);
  });

  it("propagates a second rejection without restarting the capture", async () => {
    const t = setup();
    t.captureVisibleTab.mockRejectedValue(quota);
    const check = expect(t.start()).rejects.toBe(quota);
    await vi.runAllTimersAsync();
    await check;
    expect(t.captureVisibleTab).toHaveBeenCalledTimes(2);
    expect(t.setOverlayHidden).toHaveBeenLastCalledWith(false);
  });

  it("cancels the wait immediately and restores scroll on Escape", async () => {
    const t = setup();
    t.captureVisibleTab.mockResolvedValueOnce("first").mockRejectedValueOnce(quota);
    const check = expect(t.start()).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(100);
    t.controller.abort();
    await check;
    expect(vi.getTimerCount()).toBe(0);
    expect(t.captureVisibleTab).toHaveBeenCalledTimes(2);
    expect(t.readMetrics().scrollY).toBe(0);
    expect(t.setOverlayHidden).toHaveBeenLastCalledWith(false);
  });

  it("does not capture a different viewport after waiting", async () => {
    const t = setup();
    t.captureVisibleTab.mockRejectedValueOnce(quota);
    const check = expect(t.start()).rejects.toThrow("Viewport changed");
    await vi.advanceTimersByTimeAsync(100);
    t.scrollTo(0, 20);
    await vi.runAllTimersAsync();
    await check;
    expect(t.captureVisibleTab).toHaveBeenCalledTimes(1);
  });

  it("does not retry permission failures", async () => {
    const t = setup();
    const denied = new Error("Permission denied");
    t.captureVisibleTab.mockRejectedValue(denied);
    await expect(t.start()).rejects.toBe(denied);
    expect(t.captureVisibleTab).toHaveBeenCalledTimes(1);
  });
});

describe("full page capture helpers", () => {
  it("plans negative RTL offsets and preserves a scrolled origin", () => {
    const metrics = readFullPageMetrics({
      innerWidth: 500, innerHeight: 400, scrollX: -210, scrollY: 0, devicePixelRatio: 1,
      getComputedStyle: () => ({ direction: "rtl" }),
      document: { documentElement: {
        clientWidth: 500, clientHeight: 400, scrollWidth: 1230, scrollHeight: 400
      } }
    });
    expect(metrics.scrollX).toBe(-210);
    expect(createFullPageTilePlan(metrics).tiles.map(tile => tile.scrollX)).toEqual([-730, -230, 0]);
  });

  it("corrects a missed scroll once before requesting the affected tile", async () => {
    let y = 0;
    let attempts = 0;
    const result = await captureFullPageTiles({
      readMetrics: () => createFullPageMetrics({
        viewportWidth: 300, viewportHeight: 400, scrollHeight: 800, scrollY: y
      }),
      waitForPaint: async () => {},
      scrollTo: (_, top) => { y = top && ++attempts === 1 ? 300 : top; },
      captureVisibleTab: async () => String(y)
    });
    expect(attempts).toBe(2);
    expect(result.tiles.map(tile => tile.dataUrl)).toEqual(["0", "400"]);
    expect(y).toBe(0);
  });

  it("does not stitch a tile when the viewport moves during capture", async () => {
    let y = 0;
    await expect(captureFullPageTiles({
      readMetrics: () => createFullPageMetrics({
        viewportWidth: 300, viewportHeight: 400, scrollHeight: 800, scrollY: y
      }),
      waitForPaint: async () => {},
      scrollTo: (_, top) => { y = top; },
      captureVisibleTab: async () => { y++; return "drift"; }
    })).rejects.toThrow("Viewport changed");
    expect(y).toBe(0);
  });

  it("reads full page metrics from document and body dimensions", () => {
    const metrics = readFullPageMetrics({
      innerWidth: 320,
      innerHeight: 240,
      scrollX: 12,
      scrollY: 34,
      devicePixelRatio: 2,
      document: {
        documentElement: {
          clientWidth: 300,
          clientHeight: 200,
          scrollWidth: 300,
          scrollHeight: 200
        },
        body: {
          scrollWidth: 900,
          scrollHeight: 1200
        },
        scrollingElement: null
      }
    });

    expect(metrics).toEqual({
      viewportWidth: 300,
      viewportHeight: 200,
      scrollWidth: 900,
      scrollHeight: 1200,
      scrollX: 12,
      scrollY: 34,
      scrollMinX: 0,
      scrollMinY: 0,
      scrollMaxX: 600,
      scrollMaxY: 1000,
      captureViewportCssSize: {
        clientWidth: 320,
        clientHeight: 240
      },
      devicePixelRatio: 2
    });
  });

  it("keeps tile planning on the content viewport when classic scrollbars widen innerWidth", () => {
    const metrics = readFullPageMetrics({
      innerWidth: 1452,
      innerHeight: 982,
      scrollX: 0,
      scrollY: 0,
      devicePixelRatio: 1,
      document: {
        documentElement: {
          clientWidth: 1440,
          clientHeight: 982,
          scrollWidth: 1440,
          scrollHeight: 2400
        },
        body: {
          scrollWidth: 1440,
          scrollHeight: 2400
        },
        scrollingElement: null
      }
    });
    const plan = createFullPageTilePlan(metrics);

    expect(metrics.viewportWidth).toBe(1440);
    expect(metrics.captureViewportCssSize).toEqual({ clientWidth: 1452, clientHeight: 982 });
    expect(plan.viewportCssSize).toEqual({ clientWidth: 1440, clientHeight: 982 });
    expect(plan.captureViewportCssSize).toEqual({ clientWidth: 1452, clientHeight: 982 });
    expect(plan.tiles[0].pageRect).toEqual(rectFromEdges(0, 0, 1440, 982));
    expect(plan.outputCssSize).toEqual({ width: 1440, height: 2400 });
  });

  it("keeps captured tile source mapping size separate from the planning viewport", () => {
    const planningMetrics = createFullPageMetrics({
      viewportWidth: 1440,
      viewportHeight: 982,
      captureViewportWidth: 1452,
      captureViewportHeight: 982,
      scrollWidth: 3000,
      scrollHeight: 2400
    });
    const selectedRect = rectFromEdges(36, 288.594, 756, 693.594);
    const plan = createPageRectTilePlan(planningMetrics, selectedRect);
    const captureMetrics = createFullPageMetrics({
      viewportWidth: 1440,
      viewportHeight: 982,
      captureViewportWidth: 1452,
      captureViewportHeight: 982,
      scrollWidth: 3000,
      scrollHeight: 2400,
      scrollX: plan.tiles[0].scrollX,
      scrollY: plan.tiles[0].scrollY
    });
    const capturedTile = createCapturedFullPageTile({
      tile: plan.tiles[0],
      dataUrl: "data:image/png;base64,classic-scrollbars",
      metrics: captureMetrics
    });

    expect(plan.viewportCssSize).toEqual({ clientWidth: 1440, clientHeight: 982 });
    expect(plan.captureViewportCssSize).toEqual({ clientWidth: 1452, clientHeight: 982 });
    expect(capturedTile.viewportCropRect.left).toBe(0);
    expect(capturedTile.viewportCropRect.top).toBe(0);
    expect(capturedTile.viewportCropRect.right).toBe(720);
    expect(capturedTile.viewportCropRect.bottom).toBeCloseTo(405);
    expect(capturedTile.viewportCropRect.width).toBe(720);
    expect(capturedTile.viewportCropRect.height).toBeCloseTo(405);
    expect(capturedTile.destinationCssRect.left).toBe(0);
    expect(capturedTile.destinationCssRect.top).toBe(0);
    expect(capturedTile.destinationCssRect.right).toBe(720);
    expect(capturedTile.destinationCssRect.bottom).toBeCloseTo(405);
    expect(capturedTile.destinationCssRect.width).toBe(720);
    expect(capturedTile.destinationCssRect.height).toBeCloseTo(405);
    expect(capturedTile.captureViewportCssSize).toEqual({
      clientWidth: 1452,
      clientHeight: 982
    });
  });

  it("normalizes metrics and clamps scroll positions to the document range", () => {
    expect(
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 400,
        scrollWidth: 1200,
        scrollHeight: 900,
        scrollX: 9999,
        scrollY: Number.NEGATIVE_INFINITY,
        devicePixelRatio: 0
      })
    ).toMatchObject({
      viewportWidth: 500,
      viewportHeight: 400,
      scrollWidth: 1200,
      scrollHeight: 900,
      scrollX: 700,
      scrollY: 0,
      scrollMaxX: 700,
      scrollMaxY: 500,
      captureViewportCssSize: {
        clientWidth: 500,
        clientHeight: 400
      },
      devicePixelRatio: 1
    });
  });

  it("uses a Firefox-style full page bounds contract", () => {
    const metrics = createFullPageMetrics({
      viewportWidth: 500,
      viewportHeight: 400,
      scrollWidth: 1200,
      scrollHeight: 900,
      devicePixelRatio: 2
    });

    expect(getFullPageBounds(metrics)).toEqual({
      ...rectFromEdges(0, 0, 1200, 900),
      devicePixelRatio: 2
    });
  });

  it("plans vertical tiles with a bottom partial tile source crop", () => {
    const plan = createFullPageTilePlan(
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 400,
        scrollWidth: 500,
        scrollHeight: 950
      })
    );

    expect(plan.outputCssSize).toEqual({ width: 500, height: 950 });
    expect(plan.viewportCssSize).toEqual({ clientWidth: 500, clientHeight: 400 });
    expect(plan.captureViewportCssSize).toEqual({ clientWidth: 500, clientHeight: 400 });
    expect(plan.tiles).toHaveLength(3);
    expect(plan.tiles[0]).toMatchObject({
      indexX: 0,
      indexY: 0,
      scrollX: 0,
      scrollY: 0,
      pageRect: rectFromEdges(0, 0, 500, 400),
      viewportCropRect: rectFromEdges(0, 0, 500, 400),
      destinationCssRect: rectFromEdges(0, 0, 500, 400)
    });
    expect(plan.tiles[2]).toMatchObject({
      indexX: 0,
      indexY: 2,
      scrollX: 0,
      scrollY: 550,
      pageRect: rectFromEdges(0, 800, 500, 950),
      viewportCropRect: rectFromEdges(0, 250, 500, 400),
      destinationCssRect: rectFromEdges(0, 800, 500, 950)
    });
  });

  it("plans horizontal and vertical overflow without gaps", () => {
    const plan = createFullPageTilePlan(
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 400,
        scrollWidth: 1200,
        scrollHeight: 900
      })
    );
    const bottomRight = plan.tiles.at(-1);

    expect(plan.tiles).toHaveLength(9);
    expect(bottomRight).toMatchObject({
      indexX: 2,
      indexY: 2,
      scrollX: 700,
      scrollY: 500,
      pageRect: rectFromEdges(1000, 800, 1200, 900),
      viewportCropRect: rectFromEdges(300, 300, 500, 400),
      destinationCssRect: rectFromEdges(1000, 800, 1200, 900)
    });
  });

  it("plans selected page rect tiles relative to the selected bounds", () => {
    const selectedRect = rectFromEdges(240, 320, 1760, 1240);
    const plan = createPageRectTilePlan(
      createFullPageMetrics({
        viewportWidth: 800,
        viewportHeight: 600,
        scrollWidth: 2000,
        scrollHeight: 1600,
        devicePixelRatio: 2
      }),
      selectedRect
    );
    const bottomRight = plan.tiles.at(-1);

    expect(plan.bounds).toEqual({
      ...selectedRect,
      devicePixelRatio: 2
    });
    expect(plan.outputCssSize).toEqual({ width: 1520, height: 920 });
    expect(plan.viewportCssSize).toEqual({ clientWidth: 800, clientHeight: 600 });
    expect(plan.captureViewportCssSize).toEqual({ clientWidth: 800, clientHeight: 600 });
    expect(plan.tiles).toHaveLength(4);
    expect(plan.tiles[0]).toMatchObject({
      indexX: 0,
      indexY: 0,
      scrollX: 240,
      scrollY: 320,
      pageRect: rectFromEdges(240, 320, 1040, 920),
      viewportCropRect: rectFromEdges(0, 0, 800, 600),
      destinationCssRect: rectFromEdges(0, 0, 800, 600)
    });
    expect(bottomRight).toMatchObject({
      indexX: 1,
      indexY: 1,
      scrollX: 1040,
      scrollY: 920,
      pageRect: rectFromEdges(1040, 920, 1760, 1240),
      viewportCropRect: rectFromEdges(0, 0, 720, 320),
      destinationCssRect: rectFromEdges(800, 600, 1520, 920)
    });
  });

  it("clamps selected page rect tile scroll while preserving destination size", () => {
    const selectedRect = rectFromEdges(1200, 900, 1520, 1160);
    const plan = createPageRectTilePlan(
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 400,
        scrollWidth: 1600,
        scrollHeight: 1200,
        scrollX: 40,
        scrollY: 80
      }),
      selectedRect
    );

    expect(plan.outputCssSize).toEqual({ width: 320, height: 260 });
    expect(plan.tiles).toHaveLength(1);
    expect(plan.tiles[0]).toMatchObject({
      indexX: 0,
      indexY: 0,
      scrollX: 1100,
      scrollY: 800,
      pageRect: selectedRect,
      viewportCropRect: rectFromEdges(100, 100, 420, 360),
      destinationCssRect: rectFromEdges(0, 0, 320, 260)
    });
  });

  it("keeps current scroll where possible for minimal selected page rect capture", () => {
    const selectedRect = rectFromEdges(100, 500, 400, 1100);
    const plan = createPageRectTilePlan(
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 700,
        scrollWidth: 1400,
        scrollHeight: 1800,
        scrollX: 0,
        scrollY: 300
      }),
      selectedRect,
      {
        scrollStrategy: "minimal-scroll"
      }
    );

    expect(plan.tiles).toHaveLength(1);
    expect(plan.tiles[0]).toMatchObject({
      scrollX: 0,
      scrollY: 400,
      pageRect: selectedRect,
      viewportCropRect: rectFromEdges(100, 100, 400, 700),
      destinationCssRect: rectFromEdges(0, 0, 300, 600)
    });
  });

  it("keeps segment-start planning as the default for selected page rect capture", () => {
    const selectedRect = rectFromEdges(100, 500, 400, 1100);
    const plan = createPageRectTilePlan(
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 700,
        scrollWidth: 1400,
        scrollHeight: 1800,
        scrollX: 0,
        scrollY: 300
      }),
      selectedRect
    );

    expect(plan.tiles).toHaveLength(1);
    expect(plan.tiles[0]).toMatchObject({
      scrollX: 100,
      scrollY: 500,
      viewportCropRect: rectFromEdges(0, 0, 300, 600)
    });
  });

  it("keeps segment-start planning for selected bounds larger than the viewport", () => {
    const selectedRect = rectFromEdges(240, 320, 1760, 1240);
    const plan = createPageRectTilePlan(
      createFullPageMetrics({
        viewportWidth: 800,
        viewportHeight: 600,
        scrollWidth: 2000,
        scrollHeight: 1600,
        scrollX: 100,
        scrollY: 200
      }),
      selectedRect,
      {
        scrollStrategy: "minimal-scroll"
      }
    );

    expect(plan.tiles).toHaveLength(4);
    expect(plan.tiles[0]).toMatchObject({
      scrollX: 240,
      scrollY: 320,
      viewportCropRect: rectFromEdges(0, 0, 800, 600)
    });
    expect(plan.tiles.at(-1)).toMatchObject({
      scrollX: 1040,
      scrollY: 920,
      viewportCropRect: rectFromEdges(0, 0, 720, 320)
    });
  });

  it("normalizes reversed selected page rect bounds before planning tiles", () => {
    const plan = createPageRectTilePlan(
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 400,
        scrollWidth: 1200,
        scrollHeight: 900
      }),
      {
        left: 700,
        top: 650,
        right: 300,
        bottom: 250
      }
    );

    expect(plan.bounds).toEqual({
      ...rectFromEdges(300, 250, 700, 650),
      devicePixelRatio: 1
    });
    expect(plan.outputCssSize).toEqual({ width: 400, height: 400 });
    expect(plan.tiles[0]).toMatchObject({
      scrollX: 300,
      scrollY: 250,
      viewportCropRect: rectFromEdges(0, 0, 400, 400),
      destinationCssRect: rectFromEdges(0, 0, 400, 400)
    });
  });

  it("uses actual scroll offsets when preparing a captured tile", () => {
    const plan = createFullPageTilePlan(
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 400,
        scrollWidth: 500,
        scrollHeight: 950
      })
    );

    expect(
      createCapturedFullPageTile({
        tile: plan.tiles[2],
        dataUrl: "data:image/png;base64,third",
        metrics: createFullPageMetrics({
          viewportWidth: 500,
          viewportHeight: 400,
          scrollWidth: 500,
          scrollHeight: 950,
          scrollY: 550
        })
      })
    ).toMatchObject({
      dataUrl: "data:image/png;base64,third",
      actualScrollX: 0,
      actualScrollY: 550,
      viewportCropRect: rectFromEdges(0, 250, 500, 400),
      destinationCssRect: rectFromEdges(0, 800, 500, 950),
      captureViewportCssSize: {
        clientWidth: 500,
        clientHeight: 400
      }
    });
  });

  it("distinguishes a snapped offset from a capture API rejection", async () => {
    const metrics = createFullPageMetrics({
      viewportWidth: 756, viewportHeight: 469, scrollHeight: 1407, scrollY: 375
    });
    const tile = createFullPageTilePlan(metrics).tiles[1];
    expect(() => createCapturedFullPageTile({ tile, metrics, dataUrl: "unused" }))
      .toThrow("Expected scroll (0, 469), actual (0, 375), viewport 756x469");
    await expect(captureFullPageTiles({
      readMetrics: () => createFullPageMetrics({ viewportWidth: 756, viewportHeight: 469 }),
      waitForPaint: async () => {},
      scrollTo: () => {},
      captureVisibleTab: async () => { throw new Error("capture API rejected"); }
    })).rejects.toThrow("capture API rejected");
  });

  it("captures every tile and restores scroll, overlay visibility, and scroll behavior", async () => {
    const events: string[] = [];
    let currentScrollX = 0;
    let currentScrollY = 120;
    const readMetrics = (): FullPageMetrics =>
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 400,
        scrollWidth: 500,
        scrollHeight: 950,
        scrollX: currentScrollX,
        scrollY: currentScrollY
      });

    const result = await captureFullPageTiles({
      readMetrics,
      scrollTo: (x, y) => {
        events.push(`scroll:${x},${y}`);
        currentScrollX = x;
        currentScrollY = y;
      },
      waitForPaint: () => {
        events.push("paint");
        return Promise.resolve();
      },
      setOverlayHidden: (hidden) => {
        events.push(`hidden:${hidden}`);
      },
      setScrollBehaviorDisabled: (disabled) => {
        events.push(`scrollBehaviorDisabled:${disabled}`);
      },
      captureVisibleTab: async () => {
        events.push(`capture:${currentScrollY}`);
        return `data:image/png;base64,${currentScrollY}`;
      }
    });

    expect(result.tiles.map((tile) => tile.actualScrollY)).toEqual([0, 400, 550]);
    expect(result.tiles.map((tile) => tile.dataUrl)).toEqual([
      "data:image/png;base64,0",
      "data:image/png;base64,400",
      "data:image/png;base64,550"
    ]);
    expect(currentScrollY).toBe(120);
    expect(events).toEqual([
      "scrollBehaviorDisabled:true",
      "paint",
      "scroll:0,0",
      "paint",
      "hidden:true",
      "paint",
      "capture:0",
      "hidden:false",
      "paint",
      "scroll:0,400",
      "paint",
      "hidden:true",
      "paint",
      "capture:400",
      "hidden:false",
      "paint",
      "scroll:0,550",
      "paint",
      "hidden:true",
      "paint",
      "capture:550",
      "hidden:false",
      "paint",
      "scroll:0,120",
      "paint",
      "scrollBehaviorDisabled:false",
      "hidden:false"
    ]);
  });

  it("captures selected page rect tiles and restores the initial scroll position", async () => {
    const events: string[] = [];
    let currentScrollX = 12;
    let currentScrollY = 34;
    const readMetrics = (): FullPageMetrics =>
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 400,
        scrollWidth: 1600,
        scrollHeight: 1200,
        scrollX: currentScrollX,
        scrollY: currentScrollY
      });

    const result = await capturePageRectTiles({
      pageRect: rectFromEdges(420, 360, 1120, 960),
      readMetrics,
      scrollTo: (x, y) => {
        events.push(`scroll:${x},${y}`);
        currentScrollX = x;
        currentScrollY = y;
      },
      waitForPaint: () => {
        events.push("paint");
        return Promise.resolve();
      },
      setOverlayHidden: (hidden) => {
        events.push(`hidden:${hidden}`);
      },
      setScrollBehaviorDisabled: (disabled) => {
        events.push(`scrollBehaviorDisabled:${disabled}`);
      },
      captureVisibleTab: async () => {
        events.push(`capture:${currentScrollX},${currentScrollY}`);
        return `data:image/png;base64,${currentScrollX}-${currentScrollY}`;
      }
    });

    expect(result.plan.outputCssSize).toEqual({ width: 700, height: 600 });
    expect(result.tiles.map((tile) => tile.actualScrollX)).toEqual([420, 920, 420, 920]);
    expect(result.tiles.map((tile) => tile.actualScrollY)).toEqual([360, 360, 760, 760]);
    expect(result.tiles.map((tile) => tile.destinationCssRect)).toEqual([
      rectFromEdges(0, 0, 500, 400),
      rectFromEdges(500, 0, 700, 400),
      rectFromEdges(0, 400, 500, 600),
      rectFromEdges(500, 400, 700, 600)
    ]);
    expect(currentScrollX).toBe(12);
    expect(currentScrollY).toBe(34);
    expect(events.at(0)).toBe("scrollBehaviorDisabled:true");
    expect(events.slice(-4)).toEqual([
      "scroll:12,34",
      "paint",
      "scrollBehaviorDisabled:false",
      "hidden:false"
    ]);
  });

  it("uses minimal scroll for single-tile selected page rect capture", async () => {
    const events: string[] = [];
    let currentScrollX = 0;
    let currentScrollY = 300;
    const readMetrics = (): FullPageMetrics =>
      createFullPageMetrics({
        viewportWidth: 500,
        viewportHeight: 700,
        scrollWidth: 1400,
        scrollHeight: 1800,
        scrollX: currentScrollX,
        scrollY: currentScrollY
      });

    const result = await capturePageRectTiles({
      pageRect: rectFromEdges(100, 500, 400, 1100),
      readMetrics,
      scrollTo: (x, y) => {
        events.push(`scroll:${x},${y}`);
        currentScrollX = x;
        currentScrollY = y;
      },
      waitForPaint: () => Promise.resolve(),
      captureVisibleTab: async () => `data:image/png;base64,${currentScrollX}-${currentScrollY}`
    });

    expect(result.tiles).toHaveLength(1);
    expect(result.tiles[0]).toMatchObject({
      actualScrollX: 0,
      actualScrollY: 400,
      viewportCropRect: rectFromEdges(100, 100, 400, 700),
      destinationCssRect: rectFromEdges(0, 0, 300, 600)
    });
    expect(result.tiles[0].dataUrl).toBe("data:image/png;base64,0-400");
    expect(events).toEqual([
      "scroll:0,400",
      "scroll:0,300"
    ]);
  });

  it("allows selected page rect capture to opt back into segment-start planning", async () => {
    let currentScrollX = 0;
    let currentScrollY = 300;
    const result = await capturePageRectTiles({
      pageRect: rectFromEdges(100, 500, 400, 1100),
      readMetrics: () =>
        createFullPageMetrics({
          viewportWidth: 500,
          viewportHeight: 700,
          scrollWidth: 1400,
          scrollHeight: 1800,
          scrollX: currentScrollX,
          scrollY: currentScrollY
        }),
      scrollTo: (x, y) => {
        currentScrollX = x;
        currentScrollY = y;
      },
      waitForPaint: () => Promise.resolve(),
      captureVisibleTab: async () => `data:image/png;base64,${currentScrollX}-${currentScrollY}`,
      tilePlanOptions: {
        scrollStrategy: "segment-start"
      }
    });

    expect(result.tiles[0]).toMatchObject({
      actualScrollX: 100,
      actualScrollY: 500,
      viewportCropRect: rectFromEdges(0, 0, 300, 600)
    });
    expect(result.tiles[0].dataUrl).toBe("data:image/png;base64,100-500");
  });

  it("runs per-tile capture hooks and restores hook state after a failed tile", async () => {
    const events: string[] = [];
    let currentScrollY = 0;

    await expect(
      captureFullPageTiles({
        readMetrics: () =>
          createFullPageMetrics({
            viewportWidth: 500,
            viewportHeight: 400,
            scrollWidth: 500,
            scrollHeight: 950,
            scrollY: currentScrollY
          }),
        scrollTo: (_x, y) => {
          events.push(`scroll:${y}`);
          currentScrollY = y;
        },
        waitForPaint: () => {
          events.push("paint");
          return Promise.resolve();
        },
        beforeCaptureTile: (tile, index) => {
          events.push(`before:${index}:${tile.scrollY}`);
        },
        afterCaptureTile: (tile, index) => {
          events.push(`after:${index}:${tile.scrollY}`);
        },
        captureVisibleTab: async () => {
          events.push(`capture:${currentScrollY}`);

          if (currentScrollY === 400) {
            throw new Error("capture failed");
          }

          return `data:image/png;base64,${currentScrollY}`;
        }
      })
    ).rejects.toThrow("capture failed");

    expect(events).toEqual([
      "paint",
      "scroll:0",
      "paint",
      "before:0:0",
      "paint",
      "capture:0",
      "after:0:0",
      "scroll:400",
      "paint",
      "before:1:400",
      "paint",
      "capture:400",
      "after:1:400",
      "scroll:0",
      "paint"
    ]);
  });

  it.each(["before", "during"])("aborts %s capture and restores the original position", async (when) => {
    const controller = new AbortController();
    const events: string[] = [];
    let scrollY = 20;
    await expect(captureFullPageTiles({
      signal: controller.signal,
      readMetrics: () => createFullPageMetrics({
        viewportWidth: 100, viewportHeight: 100, scrollHeight: 450, scrollY
      }),
      scrollTo: (_, y) => {
        scrollY = y;
        events.push("scroll " + y);
      },
      waitForPaint: async () => {},
      beforeCaptureTile: () => { if (when === "before") controller.abort(); },
      captureVisibleTab: async () => {
        events.push("capture");
        controller.abort();
        return "data:image/png;base64,AA==";
      },
      afterCaptureTile: () => { events.push("restore"); }
    })).rejects.toMatchObject({ name: "AbortError" });
    expect(events).toEqual(["scroll 0", ...(when === "during" ? ["capture"] : []), "restore", "scroll 20"]);
  });

  it("restores runtime state when tile capture fails", async () => {
    const events: string[] = [];
    let currentScrollY = 0;

    await expect(
      captureFullPageTiles({
        readMetrics: () =>
          createFullPageMetrics({
            viewportWidth: 500,
            viewportHeight: 400,
            scrollWidth: 500,
            scrollHeight: 950,
            scrollY: currentScrollY
          }),
        scrollTo: (_x, y) => {
          events.push(`scroll:${y}`);
          currentScrollY = y;
        },
        waitForPaint: () => Promise.resolve(),
        setOverlayHidden: (hidden) => {
          events.push(`hidden:${hidden}`);
        },
        setScrollBehaviorDisabled: (disabled) => {
          events.push(`scrollBehaviorDisabled:${disabled}`);
        },
        captureVisibleTab: async () => {
          events.push(`capture:${currentScrollY}`);
          if (currentScrollY === 400) {
            throw new Error("capture failed");
          }

          return `data:image/png;base64,${currentScrollY}`;
        }
      })
    ).rejects.toThrow("capture failed");

    expect(currentScrollY).toBe(0);
    expect(events.at(-3)).toBe("scroll:0");
    expect(events.at(-2)).toBe("scrollBehaviorDisabled:false");
    expect(events.at(-1)).toBe("hidden:false");
  });

  it("rejects empty viewports and empty capture bounds", () => {
    expect(() =>
      createFullPageTilePlan(
        createFullPageMetrics({
          viewportWidth: 0,
          viewportHeight: 400,
          scrollWidth: 800,
          scrollHeight: 900
        })
      )
    ).toThrow("non-empty viewport");

    expect(() =>
      createPageRectTilePlan(
        createFullPageMetrics({
          viewportWidth: 500,
          viewportHeight: 400,
          scrollWidth: 800,
          scrollHeight: 900
        }),
        rectFromEdges(100, 100, 100, 240)
      )
    ).toThrow("non-empty document");
  });

  it("plans oversized full page output for stitch-time downscaling", () => {
    const plan = createFullPageTilePlan(
      createFullPageMetrics({
        viewportWidth: 1000,
        viewportHeight: 800,
        scrollWidth: 1000,
        scrollHeight: 20_000,
        devicePixelRatio: 2
      })
    );
    const outputPlan = getStitchOutputPixelPlan(plan.outputCssSize, {
      scaleX: 2,
      scaleY: 2
    });

    expect(plan.outputCssSize).toEqual({ width: 1000, height: 20_000 });
    expect(plan.tiles.length).toBeGreaterThan(1);
    expect(outputPlan.downscaled).toBe(true);
    expect(outputPlan.width).toBeLessThanOrEqual(MAX_CAPTURE_DIMENSION);
    expect(outputPlan.height).toBeLessThanOrEqual(MAX_CAPTURE_DIMENSION);
    expect(outputPlan.width * outputPlan.height).toBeLessThanOrEqual(MAX_CAPTURE_AREA);
  });
});
