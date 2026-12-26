import { describe, expect, it } from "vitest";
import { maskPixels, MaskHistory, redactPng, verifyMaskBitmap, MaskChangedError } from "../../src/shared/redaction";
import { rectFromEdges as box } from "../../src/shared/rect";

const frame = { clientWidth: 400, clientHeight: 200, pixelRatio: 1, masks: [] };

describe("redactions", () => {
  it("rejects a clipped screenshot before masking and tolerates fractional zoom rounding", () => {
    const retina = { ...frame, clientWidth: 1280, clientHeight: 800, pixelRatio: 2 };
    expect(() => verifyMaskBitmap(retina, 1512, 1724)).toThrow(MaskChangedError);
    expect(() => verifyMaskBitmap(retina, 2560, 1600)).not.toThrow();
    expect(() => verifyMaskBitmap({ ...frame, pixelRatio: 1.25 }, 501, 249)).not.toThrow();
  });
  it("rounds outward at non-integer scale on both axes", () => {
    expect(maskPixels(box(0.9, 4.2, 39.4, 90.5), frame, 500, 400))
      .toEqual(box(1, 8, 50, 181));
  });
  it("clips a mask at consecutive tile boundaries", () => {
    expect(maskPixels(box(20, 195, 50, 220), frame, 800, 400)).toEqual(box(40, 390, 100, 400));
    expect(maskPixels(box(20, -5, 50, 20), frame, 800, 400)).toEqual(box(40, 0, 100, 40));
  });
  it("skips decoding tiles without visible masks", async () => {
    expect(await redactPng("original", { ...frame, masks: [
      { rect: box(-55, 0, 0, 60), style: { kind: "blur", radius: 8 } }
    ] })).toBe("original");
  });
  it("restores multiple selections after clear and discards stale redo", () => {
    const h = new MaskHistory<number>();
    h.change([1, 2]);
    h.change([]);
    h.undo();
    expect(h.current).toEqual([1, 2]);
    h.redo();
    expect(h.current).toEqual([]);
    h.undo();
    h.change([3]);
    expect(h.canRedo).toBe(false);
    h.undo();
    h.undo();
    expect(h.current).toEqual([]);
    expect(h.canUndo).toBe(false);
  });
});
