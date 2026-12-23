import { getCropMessage as msg, type CropI18nMessageName } from "../../shared/i18n";
import { MaskHistory, type MaskStyle } from "../../shared/redaction";
import { normalizeRect, type CropRect } from "../../shared/rect";
import type { CropOverlayTemplate } from "./crop-template";
import { hideTarget, maskRect, targetRect, MaskChangedError, type Mask } from "./mask-target";

function button(label: CropI18nMessageName, action: () => void) {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = msg(label);
  control.addEventListener("click", action);
  return control;
}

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
  let style: MaskStyle = { kind: "blur", radius: 8 };
  let down: { x: number; y: number; id: number } | null = null;
  let effects: ReturnType<typeof hideTarget>[] = [];
  const layer = document.createElement("div");
  layer.className = "crop-masks";
  const hover = document.createElement("div");
  hover.className = "crop-mask-hover";
  hover.hidden = true;
  const bar = document.createElement("div");
  bar.className = "crop-mask-bar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", msg("maskTitle"));
  const open = button("maskTitle", begin);
  open.className = "crop-mode-button crop-mask-open";
  const selected = button("maskTitle", begin);
  selected.className = "crop-mask-selected";
  for (const node of [bar, open, selected]) node.dataset.maskControl = "true";
  template.panel.prepend(open);
  template.actions.querySelector(".crop-action-group--primary")!.prepend(selected);
  template.panel.parentElement!.append(layer, hover, bar);

  const hint = document.createElement("span");
  hint.className = "crop-mask-hint";
  hint.setAttribute("role", "status");
  const choices = document.createElement("div");
  const strength = document.createElement("input");
  strength.type = "range";
  strength.min = "3";
  strength.max = "24";
  strength.value = "8";
  strength.setAttribute("aria-label", msg("maskStrength"));
  strength.oninput = () => choose({ kind: "blur", radius: Number(strength.value) });
  const colors = document.createElement("div");
  for (const color of ["#000000", "#ffffff"] as const) {
    const swatch = button(color === "#000000" ? "maskBlack" : "maskWhite",
      () => choose({ kind: "solid", color }));
    swatch.style.setProperty("--swatch", color);
    swatch.dataset.color = color;
    colors.append(swatch);
  }

  const kinds = [
    ["blur", "maskBlur"], ["content", "maskContent"],
    ["element", "maskElement"], ["solid", "maskSolid"]
  ] as const;
  for (const [kind, label] of kinds) {
    const item = button(label, () => choose(kind === "blur"
      ? { kind, radius: Number(strength.value) }
      : kind === "solid" ? { kind, color: "#000000" } : { kind }));
    item.dataset.kind = kind;
    choices.append(item);
  }
  const undo = button("maskUndo", () => { history.undo(); sync(); });
  const redo = button("maskRedo", () => { history.redo(); sync(); });
  const reset = button("maskReset", () => change([]));
  const done = button("maskDone", () => finish(false));
  done.className = "crop-mask-done";
  const count = document.createElement("strong");
  const dock = button("maskMove", () => {
    bar.classList.toggle("crop-mask-top");
  });
  dock.title = msg("maskMove");
  dock.setAttribute("aria-label", dock.title);
  dock.textContent = "↕";
  bar.append(choices, strength, colors, count, undo, redo, reset, dock, done, hint);

  function choose(next: MaskStyle) {
    style = next;
    for (const item of choices.querySelectorAll("button")) {
      item.setAttribute("aria-pressed", String(item.dataset.kind === style.kind));
    }
    for (const item of colors.querySelectorAll("button")) {
      item.setAttribute("aria-pressed", String(style.kind === "solid" && item.dataset.color === style.color));
    }
    strength.hidden = style.kind !== "blur";
    colors.hidden = style.kind !== "solid";
    hint.textContent = msg(next.kind === "content" || next.kind === "element" ? "maskDomHint" : "maskHint");
  }

  function begin() {
    initial = history.current;
    editing = true;
    host.dataset.maskEditing = "true";
    host.focus({ preventScroll: true });
    choose(style);
    if (invalidTarget) hint.textContent = msg("maskChanged");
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
    choose(style);
    for (const mask of history.current) {
      if ("element" in mask && (mask.style.kind === "content" || mask.style.kind === "element")) {
        try {
          if (!mask.element.isConnected) throw new MaskChangedError();
          const effect = hideTarget(mask.element, mask.style.kind === "content");
          effects.push(effect);
          effect.verify();
        } catch {
          invalidTarget = true;
          hint.textContent = msg("maskChanged");
        }
      }
    }
    undo.disabled = !history.canUndo;
    redo.disabled = !history.canRedo;
    reset.disabled = !history.current.length;
    count.textContent = String(history.current.length);
    const suffix = history.current.length ? " · " + history.current.length : "";
    open.textContent = selected.textContent = msg("maskTitle") + suffix;
    open.setAttribute("aria-pressed", String(!!history.current.length));
    draw();
  }

  function draw() {
    layer.replaceChildren();
    for (const mask of history.current) {
      let rect: CropRect | null;
      try { rect = maskRect(mask); } catch { hint.textContent = msg("maskChanged"); continue; }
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
    if (style.kind === "content") node = node?.closest("svg") ?? node;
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
    const area = drag(event);
    if (area) {
      if (style.kind !== "solid" && style.kind !== "blur") {
        hint.textContent = msg("maskDomHint");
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
  choose(style);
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
