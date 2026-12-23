import { getCropMessage as msg } from "../../shared/i18n";
import { MaskHistory } from "../../shared/redaction";
import { normalizeRect, type CropRect } from "../../shared/rect";
import type { CropOverlayTemplate } from "./crop-template";
import { hideTarget, maskRect, targetRect, MaskChangedError, type Mask } from "./mask-target";
import { createMaskToolbar, maskButton } from "./mask-toolbar";

function place(node: HTMLElement, rect: CropRect) {
  Object.assign(node.style, {
    left: rect.left + "px", top: rect.top + "px",
    width: rect.width + "px", height: rect.height + "px"
  });
}

export function createMaskEditor(
  host: HTMLElement,
  template: CropOverlayTemplate,
  probe: (point: { x: number; y: number }) => Element | null
) {
  const history = new MaskHistory<Mask>();
  let editing = false;
  let initial: readonly Mask[] = [];
  let invalidTarget = false;
  let down: { x: number; y: number; id: number } | null = null;
  let effects: ReturnType<typeof hideTarget>[] = [];
  const layer = document.createElement("div");
  layer.className = "crop-masks";
  const hover = document.createElement("div");
  hover.className = "crop-mask-hover";
  hover.hidden = true;
  const toolbar = createMaskToolbar({
    undo() { history.undo(); sync(); },
    redo() { history.redo(); sync(); },
    reset() { change([]); },
    finish
  });
  const { bar, undo, redo } = toolbar;
  const open = maskButton("maskTitle", begin, "H");
  open.className = "crop-mode-button crop-mask-open";
  const selected = maskButton("maskTitle", begin, "H");
  selected.className = "crop-mask-selected";
  for (const node of [bar, open, selected]) node.dataset.maskControl = "true";
  template.panel.prepend(open);
  template.actions.querySelector(".crop-action-group--primary")!.prepend(selected);
  template.panel.parentElement!.append(layer, hover, bar);

  function begin() {
    initial = history.current;
    editing = true;
    host.dataset.maskEditing = "true";
    host.focus({ preventScroll: true });
    updateToolbar();
    draw();
  }

  function finish(cancel: boolean) {
    down = null;
    editing = false;
    delete host.dataset.maskEditing;
    hover.hidden = true;
    if (cancel && initial !== history.current) change(initial);
    host.focus({ preventScroll: true });
    draw();
  }

  function change(next: readonly Mask[]) {
    history.change(next);
    sync();
  }

  function restore() {
    for (const effect of effects) effect.restore();
    effects = [];
  }

  function sync() {
    restore();
    invalidTarget = false;
    for (const mask of history.current) {
      if ("element" in mask && (mask.style.kind === "content" || mask.style.kind === "element")) {
        try {
          if (!mask.element.isConnected) throw new MaskChangedError();
          const effect = hideTarget(mask.element, mask.style.kind === "content");
          effects.push(effect);
          effect.verify();
        } catch {
          invalidTarget = true;
        }
      }
    }
    updateToolbar();
    draw();
  }

  function updateToolbar() {
    const total = history.current.length;
    toolbar.update(total, history.canUndo, history.canRedo, invalidTarget);
    const label = total ? msg("maskCount", String(total)) : msg("maskTitle");
    open.textContent = selected.textContent = label;
    open.setAttribute("aria-pressed", String(!!total));
  }

  function draw() {
    layer.replaceChildren();
    for (const mask of history.current) {
      let rect: CropRect | null;
      try { rect = maskRect(mask); } catch { toolbar.warn("maskChanged"); continue; }
      if (!rect) continue;
      const mark = document.createElement("div");
      place(mark, rect);
      if (mask.style.kind === "solid") {
        mark.style.backgroundColor = mask.style.color;
        mark.style.zIndex = "1";
      }
      if (mask.style.kind === "blur") mark.style.backdropFilter = "blur(" + mask.style.radius + "px)";
      layer.append(mark);
    }
  }

  function target(event: PointerEvent) {
    let node = probe({ x: event.clientX, y: event.clientY });
    if (event.altKey && node?.parentElement) node = node.parentElement;
    // SVG child shapes inherit fill independently of HTML text.
    if (toolbar.style.kind === "content") node = node?.closest("svg") ?? node;
    if (!node || node.matches("html,body") || node === host || node.contains(host)) return null;
    return node;
  }

  function drag(event: PointerEvent) {
    if (!down) return null;
    const box = normalizeRect({
      left: down.x - scrollX, top: down.y - scrollY, right: event.clientX, bottom: event.clientY
    });
    return box.width >= 4 && box.height >= 4 ? box : null;
  }

  function toggle(event: PointerEvent) {
    const style = toolbar.style;
    const area = drag(event);
    if (area) {
      if (style.kind !== "solid" && style.kind !== "blur") {
        toolbar.warn("maskDragError");
        return;
      }
      change([...history.current, { style, area: {
        ...area, left: area.left + scrollX, right: area.right + scrollX,
        top: area.top + scrollY, bottom: area.bottom + scrollY
      } }]);
      return;
    }
    const element = target(event);
    const found = [...history.current].reverse().find(mask => {
      if ("element" in mask) return mask.element === element;
      const r = mask.area;
      return event.pageX >= r.left && event.pageX <= r.right &&
        event.pageY >= r.top && event.pageY <= r.bottom;
    });
    if (found) change(history.current.filter(mask => mask !== found));
    else if (element) change([...history.current, { element, style }]);
  }

  function control(event: Event) {
    return event.composedPath().some(node => node === bar || node === open || node === selected);
  }

  function pointer(event: PointerEvent) {
    if (control(event) && !down) {
      hover.hidden = true;
      return true;
    }
    if (!editing) return false;
    event.preventDefault();
    event.stopPropagation();
    if (event.type === "pointerdown" && event.button === 0) {
      down = { x: event.pageX, y: event.pageY, id: event.pointerId };
      host.setPointerCapture(event.pointerId);
    } else if (event.type === "pointerup" && down?.id === event.pointerId) {
      try { toggle(event); } finally { down = null; hover.hidden = true; }
    } else if (event.type === "pointermove") {
      const element = target(event);
      let rect = drag(event);
      if (!rect && element) {
        try { rect = targetRect(element); } catch { rect = null; }
      }
      hover.hidden = !rect;
      if (rect) place(hover, rect);
    }
    return true;
  }

  function keyboard(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    if ((key === "h" || event.code === "KeyH") && !command && !event.altKey) {
      if (!event.repeat) editing ? finish(false) : begin();
    } else if (!editing) return false;
    else if (key === "escape") finish(true);
    else if (key === "tab" && !command && !event.altKey) toolbar.moveFocus(event.shiftKey);
    else if (command && (key === "z" || event.code === "KeyZ")) (event.shiftKey ? redo : undo).click();
    else if (key === "enter" && !control(event)) finish(false);
    else {
      if (!control(event)) event.stopPropagation();
      return true;
    }
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  host.addEventListener("pointercancel", () => { down = null; hover.hidden = true; });
  sync();
  return {
    control, pointer, keyboard, restore, draw,
    get editing() { return editing; },
    get masks() { return history.current; },
    verify() {
      if (invalidTarget || !host.isConnected || document.hidden) throw new MaskChangedError();
      for (const effect of effects) effect.verify();
    }
  };
}
