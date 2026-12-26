import { getViewportRect, intersectRects, rectFromEdges, type CropRectLike } from "./rect";

export type PixelStyle =
  | { kind: "blur"; radius: number }
  | { kind: "solid"; color: "#000000" | "#ffffff" };
export type MaskStyle = PixelStyle | { kind: "content" | "element" };
export interface PixelMask {
  rect: CropRectLike;
  style: PixelStyle;
}

export class MaskHistory<T> {
  private entries: (readonly T[])[] = [[]];
  private index = 0;

  get current() { return this.entries[this.index]; }
  get canUndo() { return this.index > 0; }
  get canRedo() { return this.index + 1 < this.entries.length; }

  change(next: readonly T[]) {
    this.entries.splice(this.index + 1, Infinity, next);
    if (this.entries.length > 100) this.entries.shift();
    this.index = this.entries.length - 1;
  }

  undo() { if (this.canUndo) this.index--; }
  redo() { if (this.canRedo) this.index++; }
}

export interface MaskFrame {
  clientWidth: number;
  clientHeight: number;
  pixelRatio: number;
  masks: readonly PixelMask[];
}

export class MaskChangedError extends Error {
  constructor() { super("Redaction target changed."); }
}

export function verifyMaskBitmap(frame: MaskFrame, width: number, height: number): void {
  // innerWidth and innerHeight round CSS pixels at fractional browser zoom.
  const ratio = frame.pixelRatio;
  const tolerance = Math.ceil(ratio);
  if (!Number.isFinite(ratio) || ratio <= 0 || width <= 0 || height <= 0 ||
      Math.abs(width - frame.clientWidth * ratio) > tolerance ||
      Math.abs(height - frame.clientHeight * ratio) > tolerance) {
    throw new MaskChangedError();
  }
}

export function maskPixels(rect: CropRectLike, frame: MaskFrame, width: number, height: number) {
  const clipped = intersectRects(rect, getViewportRect(frame));
  if (!clipped) return null;
  const x = width / frame.clientWidth;
  const y = height / frame.clientHeight;
  // Round outwards so fractional zoom never leaves a sliver of the selection.
  return rectFromEdges(Math.floor(clipped.left * x), Math.floor(clipped.top * y),
    Math.min(width, Math.ceil(clipped.right * x)), Math.min(height, Math.ceil(clipped.bottom * y)));
}

export async function redactPng(dataUrl: string, frame: MaskFrame): Promise<string> {
  const visible = frame.masks.filter(({ rect }) => intersectRects(rect, getViewportRect(frame)));
  if (!visible.length) return dataUrl;

  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  verifyMaskBitmap(frame, image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  const width = canvas.width = image.naturalWidth;
  const height = canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cannot render redactions.");
  ctx.drawImage(image, 0, 0);

  const paintSolid = () => {
    for (const { style, rect } of visible) {
      if (style.kind !== "solid") continue;
      const box = maskPixels(rect, frame, width, height)!;
      ctx.fillStyle = style.color;
      ctx.fillRect(box.left, box.top, box.width, box.height);
    }
  };
  // Prevent a neighbouring blur from sampling protected pixels. Solid always wins overlaps.
  paintSolid();
  for (const { style, rect } of visible) {
    if (style.kind !== "blur") continue;
    const box = maskPixels(rect, frame, width, height)!;
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.left, box.top, box.width, box.height);
    ctx.clip();
    ctx.filter = "blur(" + style.radius * width / frame.clientWidth + "px)";
    if (!ctx.filter.startsWith("blur(")) throw new Error("Blur is unavailable.");
    // Replace the source, including partially transparent edges of the filter.
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(canvas, 0, 0);
    ctx.restore();
  }
  paintSolid();
  const output = canvas.toDataURL("image/png");
  if (!output.startsWith("data:image/png;")) throw new Error("Cannot encode redactions.");
  return output;
}
