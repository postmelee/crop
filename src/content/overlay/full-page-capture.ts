import { type OutputCssSize } from "../../shared/stitch-image";
import { type ViewportCssSize } from "../../shared/crop-image";
import {
  normalizeRect,
  rectFromEdges,
  type CropRect,
  type CropRectLike
} from "../../shared/rect";

export interface FullPageMetricsInput {
  readonly viewportWidth?: number | null;
  readonly viewportHeight?: number | null;
  readonly scrollWidth?: number | null;
  readonly scrollHeight?: number | null;
  readonly scrollX?: number | null;
  readonly scrollY?: number | null;
  readonly scrollMinX?: number | null;
  readonly scrollMinY?: number | null;
  readonly scrollMaxX?: number | null;
  readonly scrollMaxY?: number | null;
  readonly captureViewportWidth?: number | null;
  readonly captureViewportHeight?: number | null;
  readonly devicePixelRatio?: number | null;
}

export interface FullPageMetrics {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly scrollWidth: number;
  readonly scrollHeight: number;
  readonly scrollX: number;
  readonly scrollY: number;
  readonly scrollMinX: number;
  readonly scrollMinY: number;
  readonly scrollMaxX: number;
  readonly scrollMaxY: number;
  readonly captureViewportCssSize: ViewportCssSize;
  readonly devicePixelRatio: number;
}

export interface FullPageBounds extends CropRect {
  readonly devicePixelRatio: number;
}

export interface FullPageTile {
  readonly indexX: number;
  readonly indexY: number;
  readonly pageRect: CropRect;
  readonly viewportCropRect: CropRect;
  readonly destinationCssRect: CropRect;
  readonly scrollX: number;
  readonly scrollY: number;
}

export interface FullPageTilePlan {
  readonly bounds: FullPageBounds;
  readonly viewportCssSize: {
    readonly clientWidth: number;
    readonly clientHeight: number;
  };
  readonly captureViewportCssSize: ViewportCssSize;
  readonly outputCssSize: OutputCssSize;
  readonly tiles: readonly FullPageTile[];
}

export type PageRectTileScrollStrategy = "segment-start" | "minimal-scroll";

export interface PageRectTilePlanOptions {
  readonly scrollStrategy?: PageRectTileScrollStrategy;
}

export interface CapturedFullPageTile {
  readonly tile: FullPageTile;
  readonly dataUrl: string;
  readonly actualScrollX: number;
  readonly actualScrollY: number;
  readonly viewportCropRect: CropRect;
  readonly destinationCssRect: CropRect;
  readonly captureViewportCssSize: ViewportCssSize;
}

export interface FullPageCaptureLoopResult {
  readonly plan: FullPageTilePlan;
  readonly tiles: readonly CapturedFullPageTile[];
}

export interface FullPageCaptureLoopOptions {
  readonly signal?: AbortSignal;
  readonly captureVisibleTab: () => Promise<string>;
  readonly readMetrics?: () => FullPageMetrics;
  readonly scrollTo?: (x: number, y: number) => void | Promise<void>;
  readonly waitForPaint?: () => Promise<void>;
  readonly setOverlayHidden?: (hidden: boolean) => void;
  readonly setScrollBehaviorDisabled?: (disabled: boolean) => void;
  readonly beforeCaptureTile?: (tile: FullPageTile, index: number) => void | Promise<void>;
  readonly afterCaptureTile?: (tile: FullPageTile, index: number) => void | Promise<void>;
}

export interface PageRectCaptureLoopOptions extends FullPageCaptureLoopOptions {
  readonly pageRect: CropRectLike;
  readonly tilePlanOptions?: PageRectTilePlanOptions;
}

interface FullPageElementLike {
  readonly clientWidth: number;
  readonly clientHeight: number;
  readonly scrollWidth: number;
  readonly scrollHeight: number;
}

interface FullPageDocumentLike {
  readonly documentElement: FullPageElementLike;
  readonly body?: Pick<FullPageElementLike, "scrollWidth" | "scrollHeight"> | null;
  readonly scrollingElement?: FullPageElementLike | null;
}

interface FullPageWindowLike {
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly scrollX: number;
  readonly scrollY: number;
  readonly devicePixelRatio: number;
  readonly getComputedStyle?: (element: Element) => Pick<CSSStyleDeclaration, "direction">;
  readonly document: FullPageDocumentLike;
}

const TILE_FIT_EPSILON = 0.5;

export function readFullPageMetrics(win: FullPageWindowLike = window): FullPageMetrics {
  const documentElement = win.document.documentElement;
  const scrollingElement = win.document.scrollingElement;
  const body = win.document.body;
  const viewportWidth = firstPositive(
    documentElement.clientWidth,
    scrollingElement?.clientWidth,
    win.innerWidth
  );
  const viewportHeight = firstPositive(
    documentElement.clientHeight,
    scrollingElement?.clientHeight,
    win.innerHeight
  );
  const scrollWidth = Math.max(
    viewportWidth,
    toNonNegative(documentElement.scrollWidth),
    toNonNegative(scrollingElement?.scrollWidth),
    toNonNegative(body?.scrollWidth)
  );
  const scrollHeight = Math.max(
    viewportHeight,
    toNonNegative(documentElement.scrollHeight),
    toNonNegative(scrollingElement?.scrollHeight),
    toNonNegative(body?.scrollHeight)
  );

  const rtl = win.getComputedStyle?.(documentElement as Element).direction === "rtl";
  return createFullPageMetrics({
    scrollMinX: rtl ? viewportWidth - scrollWidth : 0,
    viewportWidth,
    viewportHeight,
    scrollWidth,
    scrollHeight,
    scrollX: win.scrollX,
    scrollY: win.scrollY,
    captureViewportWidth: win.innerWidth,
    captureViewportHeight: win.innerHeight,
    devicePixelRatio: win.devicePixelRatio
  });
}

export function createFullPageMetrics(input: FullPageMetricsInput): FullPageMetrics {
  const viewportWidth = toNonNegative(input.viewportWidth);
  const viewportHeight = toNonNegative(input.viewportHeight);
  const scrollMinX = toFiniteNumber(input.scrollMinX, 0);
  const scrollMinY = toFiniteNumber(input.scrollMinY, 0);
  const scrollWidth = Math.max(toNonNegative(input.scrollWidth), viewportWidth);
  const scrollHeight = Math.max(toNonNegative(input.scrollHeight), viewportHeight);
  const defaultScrollMaxX = scrollMinX + Math.max(0, scrollWidth - viewportWidth);
  const defaultScrollMaxY = scrollMinY + Math.max(0, scrollHeight - viewportHeight);
  const scrollMaxX = Math.max(scrollMinX, toFiniteNumber(input.scrollMaxX, defaultScrollMaxX));
  const scrollMaxY = Math.max(scrollMinY, toFiniteNumber(input.scrollMaxY, defaultScrollMaxY));
  const captureViewportCssSize = {
    clientWidth: firstPositive(input.captureViewportWidth, viewportWidth),
    clientHeight: firstPositive(input.captureViewportHeight, viewportHeight)
  };

  return {
    viewportWidth,
    viewportHeight,
    scrollWidth,
    scrollHeight,
    scrollX: clamp(toFiniteNumber(input.scrollX, scrollMinX), scrollMinX, scrollMaxX),
    scrollY: clamp(toFiniteNumber(input.scrollY, scrollMinY), scrollMinY, scrollMaxY),
    scrollMinX,
    scrollMinY,
    scrollMaxX,
    scrollMaxY,
    captureViewportCssSize,
    devicePixelRatio: Math.max(1, toFiniteNumber(input.devicePixelRatio, 1))
  };
}

export function getFullPageBounds(metrics: FullPageMetrics): FullPageBounds {
  const left = metrics.scrollMinX;
  const top = metrics.scrollMinY;

  return {
    ...rectFromEdges(left, top, left + metrics.scrollWidth, top + metrics.scrollHeight),
    devicePixelRatio: metrics.devicePixelRatio
  };
}

export function createFullPageTilePlan(
  metrics: FullPageMetrics
): FullPageTilePlan {
  return createPageRectTilePlan(metrics, getFullPageBounds(metrics));
}

export function createPageRectTilePlan(
  metrics: FullPageMetrics,
  pageRect: CropRectLike,
  options: PageRectTilePlanOptions = {}
): FullPageTilePlan {
  if (metrics.viewportWidth <= 0 || metrics.viewportHeight <= 0) {
    throw new Error("Full page capture requires a non-empty viewport.");
  }

  const normalizedBounds = normalizeRect(pageRect);
  const bounds = {
    ...normalizedBounds,
    devicePixelRatio: metrics.devicePixelRatio
  };

  validateCaptureBounds(bounds);

  const xSegments = createSegments(
    normalizedBounds.left,
    normalizedBounds.right,
    metrics.viewportWidth
  );
  const ySegments = createSegments(
    normalizedBounds.top,
    normalizedBounds.bottom,
    metrics.viewportHeight
  );
  const tiles: FullPageTile[] = [];
  const useMinimalScrollX =
    options.scrollStrategy === "minimal-scroll" && bounds.width <= metrics.viewportWidth;
  const useMinimalScrollY =
    options.scrollStrategy === "minimal-scroll" && bounds.height <= metrics.viewportHeight;

  for (let yIndex = 0; yIndex < ySegments.length; yIndex += 1) {
    const ySegment = ySegments[yIndex];
    const scrollY = getTileAxisScroll({
      segmentStart: ySegment.start,
      segmentEnd: ySegment.end,
      viewportSize: metrics.viewportHeight,
      currentScroll: metrics.scrollY,
      scrollMin: metrics.scrollMinY,
      scrollMax: metrics.scrollMaxY,
      useMinimalScroll: useMinimalScrollY
    });

    for (let xIndex = 0; xIndex < xSegments.length; xIndex += 1) {
      const xSegment = xSegments[xIndex];
      const scrollX = getTileAxisScroll({
        segmentStart: xSegment.start,
        segmentEnd: xSegment.end,
        viewportSize: metrics.viewportWidth,
        currentScroll: metrics.scrollX,
        scrollMin: metrics.scrollMinX,
        scrollMax: metrics.scrollMaxX,
        useMinimalScroll: useMinimalScrollX
      });
      const pageRect = rectFromEdges(
        xSegment.start,
        ySegment.start,
        xSegment.end,
        ySegment.end
      );

      tiles.push({
        indexX: xIndex,
        indexY: yIndex,
        pageRect,
        viewportCropRect: rectFromEdges(
          pageRect.left - scrollX,
          pageRect.top - scrollY,
          pageRect.right - scrollX,
          pageRect.bottom - scrollY
        ),
        destinationCssRect: rectFromEdges(
          pageRect.left - bounds.left,
          pageRect.top - bounds.top,
          pageRect.right - bounds.left,
          pageRect.bottom - bounds.top
        ),
        scrollX,
        scrollY
      });
    }
  }

  return {
    bounds,
    viewportCssSize: {
      clientWidth: metrics.viewportWidth,
      clientHeight: metrics.viewportHeight
    },
    captureViewportCssSize: metrics.captureViewportCssSize,
    outputCssSize: {
      width: bounds.width,
      height: bounds.height
    },
    tiles
  };
}

export async function captureFullPageTiles(
  options: FullPageCaptureLoopOptions
): Promise<FullPageCaptureLoopResult> {
  return captureTiles(options, (metrics) => createFullPageTilePlan(metrics));
}

export async function capturePageRectTiles(
  options: PageRectCaptureLoopOptions
): Promise<FullPageCaptureLoopResult> {
  return captureTiles(options, (metrics) =>
    createPageRectTilePlan(metrics, options.pageRect, {
      scrollStrategy: "minimal-scroll",
      ...options.tilePlanOptions
    })
  );
}

async function captureTiles(
  options: FullPageCaptureLoopOptions,
  createTilePlan: (metrics: FullPageMetrics) => FullPageTilePlan
): Promise<FullPageCaptureLoopResult> {
  const readMetrics = options.readMetrics ?? readFullPageMetrics;
  const move = options.scrollTo ?? defaultScrollTo;
  const scrollTo = (x: number, y: number) => {
    options.signal?.throwIfAborted();
    return move(x, y);
  };
  const waitForPaint = options.waitForPaint ?? waitForNextPaint;
  options.signal?.throwIfAborted();
  const initialMetrics = readMetrics();
  const plan = createTilePlan(initialMetrics);
  const tiles: CapturedFullPageTile[] = [];

  const restoreSnap = options.scrollTo ? undefined : suspendScrollSnap();
  options.setScrollBehaviorDisabled?.(true);

  try {
    await waitForPaint();

    for (let index = 0; index < plan.tiles.length; index += 1) {
      const tile = plan.tiles[index];

      await scrollTo(tile.scrollX, tile.scrollY);
      await waitForPaint();

      options.signal?.throwIfAborted();
      if (options.beforeCaptureTile) {
        await options.beforeCaptureTile(tile, index);
        await waitForPaint();
      }

      let dataUrl: string;
      let measured: FullPageMetrics;

      try {
        measured = readMetrics();
        if (!isViewportCropRectVisible(getTileCropRect(tile, measured), measured)) {
          // A snap point or a deferred scroll can leave the target partly off screen.
          await scrollTo(tile.scrollX, tile.scrollY);
          await waitForPaint();
          measured = readMetrics();
          assertTileVisible(tile, measured);
        }

        if (options.setOverlayHidden) {
          options.setOverlayHidden(true);
          await waitForPaint();
        }

        const { signal } = options;
        signal?.throwIfAborted();
        try {
          dataUrl = await options.captureVisibleTab();
        } catch (error) {
          if (!(error instanceof Error) ||
              !error.message.includes("MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND")) {
            throw error;
          }

          // Keep this tile in place and the overlay hidden for one quota window.
          await waitForCaptureQuota(signal);
          signal?.throwIfAborted();
          if (typeof document !== "undefined" && document.hidden) {
            throw error;
          }
          verifyCaptureMetrics(measured, readMetrics());
          dataUrl = await options.captureVisibleTab();
        }
        signal?.throwIfAborted();
      } finally {
        if (options.setOverlayHidden) {
          options.setOverlayHidden(false);
        }

        await options.afterCaptureTile?.(tile, index);

        if (options.setOverlayHidden) {
          await waitForPaint();
        }
      }

      options.signal?.throwIfAborted();
      tiles.push(
        createCapturedFullPageTile({
          tile,
          dataUrl,
          metrics: verifyCaptureMetrics(measured, readMetrics())
        })
      );
    }

    return {
      plan,
      tiles
    };
  } finally {
    try {
      // Restoration must still run when the capture signal is aborted.
      await move(initialMetrics.scrollX, initialMetrics.scrollY);
      await waitForPaint();
    } finally {
      restoreSnap?.();
      options.setScrollBehaviorDisabled?.(false);
      options.setOverlayHidden?.(false);
    }
  }
}

export function createCapturedFullPageTile(input: {
  readonly tile: FullPageTile;
  readonly dataUrl: string;
  readonly metrics: FullPageMetrics;
}): CapturedFullPageTile {
  const viewportCropRect = assertTileVisible(input.tile, input.metrics);
  return {
    tile: input.tile,
    dataUrl: input.dataUrl,
    actualScrollX: input.metrics.scrollX,
    actualScrollY: input.metrics.scrollY,
    viewportCropRect,
    destinationCssRect: input.tile.destinationCssRect,
    captureViewportCssSize: input.metrics.captureViewportCssSize
  };
}

function waitForCaptureQuota(signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, 1100);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function verifyCaptureMetrics(before: FullPageMetrics, after: FullPageMetrics): FullPageMetrics {
  if (
    before.scrollX !== after.scrollX || before.scrollY !== after.scrollY ||
    before.viewportWidth !== after.viewportWidth || before.viewportHeight !== after.viewportHeight ||
    before.captureViewportCssSize.clientWidth !== after.captureViewportCssSize.clientWidth ||
    before.captureViewportCssSize.clientHeight !== after.captureViewportCssSize.clientHeight
  ) {
    throw new Error("Viewport changed during tile capture.");
  }
  return before;
}

function getTileCropRect(tile: FullPageTile, metrics: FullPageMetrics): CropRect {
  return rectFromEdges(
    tile.pageRect.left - metrics.scrollX,
    tile.pageRect.top - metrics.scrollY,
    tile.pageRect.right - metrics.scrollX,
    tile.pageRect.bottom - metrics.scrollY
  );
}

function assertTileVisible(tile: FullPageTile, metrics: FullPageMetrics): CropRect {
  const rect = getTileCropRect(tile, metrics);
  if (!isViewportCropRectVisible(rect, metrics)) {
    throw new Error(
      "Captured tile no longer fits inside the visible viewport. " +
      `Expected scroll (${tile.scrollX}, ${tile.scrollY}), ` +
      `actual (${metrics.scrollX}, ${metrics.scrollY}), ` +
      `viewport ${metrics.viewportWidth}x${metrics.viewportHeight}.`
    );
  }

  return rect;
}

function validateCaptureBounds(bounds: CropRect): void {
  if (bounds.width <= 0 || bounds.height <= 0) {
    throw new Error("Full page capture requires a non-empty document.");
  }
}

function getTileAxisScroll(input: {
  readonly segmentStart: number;
  readonly segmentEnd: number;
  readonly viewportSize: number;
  readonly currentScroll: number;
  readonly scrollMin: number;
  readonly scrollMax: number;
  readonly useMinimalScroll: boolean;
}): number {
  if (!input.useMinimalScroll) {
    return clamp(input.segmentStart, input.scrollMin, input.scrollMax);
  }

  const minimumVisibleScroll = input.segmentEnd - input.viewportSize;
  const maximumVisibleScroll = input.segmentStart;

  return clamp(
    clamp(input.currentScroll, minimumVisibleScroll, maximumVisibleScroll),
    input.scrollMin,
    input.scrollMax
  );
}

function createSegments(start: number, end: number, size: number): ReadonlyArray<{
  readonly start: number;
  readonly end: number;
}> {
  const segments: Array<{ start: number; end: number }> = [];

  for (let segmentStart = start; segmentStart < end; segmentStart += size) {
    segments.push({
      start: segmentStart,
      end: Math.min(end, segmentStart + size)
    });
  }

  return segments;
}

function isViewportCropRectVisible(rect: CropRect, metrics: FullPageMetrics): boolean {
  return (
    rect.left >= -TILE_FIT_EPSILON &&
    rect.top >= -TILE_FIT_EPSILON &&
    rect.right <= metrics.viewportWidth + TILE_FIT_EPSILON &&
    rect.bottom <= metrics.viewportHeight + TILE_FIT_EPSILON
  );
}

function suspendScrollSnap(): () => void {
  const { style } = document.scrollingElement instanceof HTMLElement
    ? document.scrollingElement : document.documentElement;
  const value = style.scrollSnapType;
  const priority = style.getPropertyPriority("scroll-snap-type");
  style.setProperty("scroll-snap-type", "none", "important");
  return () => style.setProperty("scroll-snap-type", value, priority);
}

function defaultScrollTo(x: number, y: number): void {
  window.scrollTo({ left: x, top: y, behavior: "instant" });
}

function waitForNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.setTimeout(resolve, 0);
    });
  });
}

function firstPositive(...values: ReadonlyArray<number | null | undefined>): number {
  for (const value of values) {
    const normalized = toNonNegative(value);

    if (normalized > 0) {
      return normalized;
    }
  }

  return 0;
}

function toNonNegative(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, value);
}

function toFiniteNumber(value: number | null | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }

  return value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
