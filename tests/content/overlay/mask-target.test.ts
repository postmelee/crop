import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureMaskedFrame, MaskChangedError, maskRect, type Mask } from "../../../src/content/overlay/mask-target";
import { rectFromEdges } from "../../../src/shared/rect";

describe("redaction capture guards", () => {
  beforeEach(() => {
    vi.stubGlobal("devicePixelRatio", 1);
    vi.stubGlobal("innerWidth", 800);
    vi.stubGlobal("innerHeight", 500);
    vi.stubGlobal("scrollY", 300);
    vi.stubGlobal("scrollX", -50);
    vi.stubGlobal("document", {});
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("cancels pixel masking on pinch zoom or a display scale change", async () => {
    const mask: Mask = { area: rectFromEdges(0, 320, 400, 360), style: { kind: "solid", color: "#000000" } };
    const capture = vi.fn(async () => {
      vi.stubGlobal("devicePixelRatio", 2);
      return "raw";
    });
    vi.stubGlobal("visualViewport", { scale: 1.5 });
    await expect(captureMaskedFrame([mask], () => {}, capture)).rejects.toThrow(MaskChangedError);
    expect(capture).not.toHaveBeenCalled();
    vi.stubGlobal("visualViewport", { scale: 1, offsetLeft: 0, offsetTop: 0 });
    await expect(captureMaskedFrame([mask], () => {}, capture)).rejects.toThrow(MaskChangedError);
    expect(capture).toHaveBeenCalledOnce();
  });

  it("reprojects manual areas on each scroll, including RTL", () => {
    expect(maskRect({ area: rectFromEdges(-40, 240, 200, 480),
      style: { kind: "solid", color: "#ffffff" } })).toEqual(rectFromEdges(10, -60, 250, 180));
  });

  it("never requests pixels after losing a target", async () => {
    const capture = vi.fn(async () => "raw");
    const element = { isConnected: false, getBoundingClientRect: () => rectFromEdges(0, 0, 5, 5) };
    await expect(captureMaskedFrame([{ element: element as unknown as Element,
      style: { kind: "element" } }], () => {}, capture)).rejects.toThrow(MaskChangedError);
    expect(capture).not.toHaveBeenCalled();
  });

  it("drops the raw image if the element moves during capture", async () => {
    let x = 100;
    const element = { isConnected: true, ownerDocument: document,
      getBoundingClientRect: () => rectFromEdges(x, 2, x + 100, 32) };
    const mask: Mask = { element: element as unknown as Element, style: { kind: "blur", radius: 6 } };
    await expect(captureMaskedFrame([mask], () => {}, async () => {
      x = 50;
      return "raw";
    })).rejects.toThrow(MaskChangedError);
  });

  it("propagates Chrome quota failures for the existing tile retry", async () => {
    const error = new Error("MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND");
    await expect(captureMaskedFrame([{ area: rectFromEdges(0, 320, 400, 360),
      style: { kind: "solid", color: "#000000" } }], () => {}, async () => {
      throw error;
    })).rejects.toBe(error);
  });
});
