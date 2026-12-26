import { projectIframeViewportRectToParentViewport } from "../../firefox-derived/overlay-helpers";
import { pageRectToViewportRect, type CropRect } from "../../shared/rect";
import { MaskChangedError, redactPng, type MaskFrame, type MaskStyle, type PixelStyle } from "../../shared/redaction";
export { MaskChangedError };

export type Mask =
  | { element: Element; style: MaskStyle }
  | { area: CropRect; style: PixelStyle };

export function targetRect(element: Element): CropRect | null {
  const bounds = element.getBoundingClientRect();
  if (!element.isConnected || !bounds.width || !bounds.height) throw new MaskChangedError();
  let rect: CropRect | null = bounds;
  let doc = element.ownerDocument;
  while (doc !== document) {
    const frame = doc.defaultView?.frameElement;
    if (!frame?.isConnected) throw new MaskChangedError();
    rect = projectIframeViewportRectToParentViewport(frame, rect);
    if (!rect) return null;
    doc = frame.ownerDocument;
  }
  return rect;
}

export function maskRect(mask: Mask): CropRect | null {
  return "element" in mask ? targetRect(mask.element) : pageRectToViewportRect(mask.area, {
    scrollX, scrollY,
    clientWidth: innerWidth, clientHeight: innerHeight
  });
}

// Keep layout and hit testing intact. Mark only the target, never copy page text.
const media = "img,video,canvas,svg,iframe,object,embed,audio,picture,input[type=image]";
export function hideTarget(element: Element, contentOnly: boolean) {
  const attr = "data-crop-hide-" + crypto.getRandomValues(new Uint32Array(3)).join("-");
  const selector = "[" + attr + "]";
  const root = element.getRootNode() as Document | ShadowRoot;
  const sheet = element.ownerDocument.createElement("style");
  const text = [selector, selector + " *"].join(",");
  sheet.textContent = contentOnly ? `
    :is(${text}), :is(${text})::before, :is(${text})::after,
    :is(${text})::marker, :is(${text})::placeholder {
      -webkit-text-fill-color: transparent !important;
      -webkit-text-stroke-width: 0 !important;
      text-shadow: none !important;
      text-decoration-color: transparent !important;
      caret-color: transparent !important;
      transition: none !important;
    }
    :is(${text}):is(${media}) { opacity: 0 !important; }
  ` : `${selector} { opacity: 0 !important; transition: none !important; }`;
  const parent = root === element.ownerDocument ? element.ownerDocument.head : root;
  if (!parent) throw new MaskChangedError();
  parent.append(sheet);
  element.setAttribute(attr, "");
  function verify() {
    if (!sheet.isConnected || !element.hasAttribute(attr)) throw new MaskChangedError();
    const nodes = contentOnly ? [element, ...element.querySelectorAll("*")] : [element];
    for (const node of nodes) {
      const css = getComputedStyle(node);
      if (!contentOnly || node.matches(media)) {
        if (css.opacity !== "0") throw new MaskChangedError();
      } else if (node.shadowRoot || css.webkitTextFillColor !== "rgba(0, 0, 0, 0)") {
        throw new MaskChangedError();
      }
    }
  }
  return {
    verify,
    restore() {
      element.removeAttribute(attr);
      sheet.remove();
    }
  };
}

export function measureMasks(masks: readonly Mask[]): MaskFrame {
  const pixels = masks.flatMap(mask => {
    const rect = maskRect(mask);
    const style = mask.style;
    if (!rect || (style.kind !== "blur" && style.kind !== "solid")) return [];
    return [{ rect, style }];
  });
  const viewport = globalThis.visualViewport;
  if (pixels.length && viewport && (viewport.scale !== 1 || viewport.offsetLeft || viewport.offsetTop)) {
    throw new MaskChangedError();
  }
  return { clientWidth: innerWidth, clientHeight: innerHeight, pixelRatio: globalThis.devicePixelRatio, masks: pixels };
}

export async function captureMaskedFrame(
  masks: readonly Mask[], verify: () => void, capture: () => Promise<string>
) {
  if (!masks.length) return capture();
  verify();
  const before = measureMasks(masks);
  const original = await capture();
  verify();
  const after = measureMasks(masks);
  if (before.pixelRatio !== after.pixelRatio ||
      before.clientWidth !== after.clientWidth || before.clientHeight !== after.clientHeight ||
      before.masks.length !== after.masks.length || before.masks.some(({ rect }, index) => {
        const next = after.masks[index].rect;
        return rect.left !== next.left || rect.top !== next.top ||
          rect.right !== next.right || rect.bottom !== next.bottom;
      })) {
    throw new MaskChangedError();
  }
  return redactPng(original, before);
}
