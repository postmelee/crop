import { getCropMessage as msg, type CropI18nMessageName } from "../../shared/i18n";
import type { MaskStyle } from "../../shared/redaction";
import { isMacLikePlatform } from "./crop-template";

const tools = [
  ["blur", "maskBlur", "maskBlurDetail", "M12 2C9 6 5 10 5 14a7 7 0 0 0 14 0c0-4-4-8-7-12ZM9 14a3 3 0 0 0 3 3"],
  ["content", "maskContent", "maskContentDetail", "M5 8V5h14v3M12 5v4m0 6v4m-3 0h6M3 3l18 18"],
  ["element", "maskElement", "maskElementDetail", "M8 4H4v4m0 3v2m0 3v4h4m3 0h2m3 0h4v-4m0-3v-2m0-3V4h-4m-3 0h-2"],
  ["solid", "maskSolid", "maskSolidDetail", "M4 5h16v14H4z"]
] as const;

function icon(path: string) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const line = document.createElementNS(ns, "path");
  line.setAttribute("d", path);
  svg.append(line);
  return svg;
}

function part(className: string) {
  const node = document.createElement("span");
  node.className = "crop-mask-" + className;
  return node;
}

export function maskButton(label: CropI18nMessageName, action: () => void, shortcut?: string) {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = msg(label);
  if (shortcut) control.title = msg("actionTitleWithShortcut", [msg(label), shortcut]);
  control.addEventListener("click", action);
  return control;
}

function iconButton(label: CropI18nMessageName, path: string, action: () => void, shortcut?: string) {
  const button = maskButton(label, action, shortcut);
  button.dataset.tip = button.title || msg(label);
  button.removeAttribute("title");
  button.setAttribute("aria-label", msg(label));
  if (shortcut) button.setAttribute("aria-description", shortcut);
  button.replaceChildren(icon(path));
  return button;
}

export function createMaskToolbar(actions: {
  undo(): void;
  redo(): void;
  reset(): void;
  finish(cancel: boolean): void;
}) {
  const mac = isMacLikePlatform();
  const bar = document.createElement("div");
  bar.className = "crop-mask-bar";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", msg("maskTitle"));

  const choices = part("choices");
  const settings = part("settings");
  const slider = part("slider");
  const value = part("value");
  const strength = document.createElement("input");
  strength.type = "range";
  strength.min = "3";
  strength.max = "24";
  strength.value = "8";
  strength.setAttribute("aria-label", msg("maskStrength"));
  strength.setAttribute("aria-description", msg("maskNext"));
  slider.dataset.tip = msg("maskStrength") + " · " + msg("maskNext");
  slider.append(strength, value);

  const colors = part("colors");
  let color: "#000000" | "#ffffff" = "#000000";
  for (const swatch of ["#000000", "#ffffff"] as const) {
    const label = swatch === "#000000" ? "maskBlack" : "maskWhite";
    const button = maskButton(label, () => {
      color = swatch;
      choose("solid");
    });
    button.setAttribute("aria-label", msg(label));
    button.setAttribute("aria-description", msg("maskNext"));
    button.dataset.tip = msg(label) + " · " + msg("maskNext");
    button.textContent = "";
    button.style.setProperty("--swatch", swatch);
    button.dataset.color = swatch;
    colors.append(button);
  }

  const name = part("name");
  settings.append(slider, colors, name);
  for (const [tool, label, detail, path] of tools) {
    const button = iconButton(label, path, () => choose(tool));
    const domOnly = tool === "content" || tool === "element";
    const hint = domOnly ? msg("maskDomHint", mac ? "Option" : "Alt") : msg("maskHint");
    button.dataset.kind = tool;
    button.dataset.tip = msg(label) + " · " + msg(detail);
    button.setAttribute("aria-description", [msg(detail), hint, msg("maskRemove")].join(" "));
    choices.append(button);
  }

  const undo = iconButton("maskUndo", "M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2",
    actions.undo, mac ? "⌘Z" : "Ctrl+Z");
  const redo = iconButton("maskRedo", "M15 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2",
    actions.redo, mac ? "⇧⌘Z" : "Ctrl+Shift+Z");
  const reset = iconButton("maskReset", "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7", actions.reset);
  const dock = iconButton("maskMove", "M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5",
    () => bar.classList.toggle("crop-mask-top"));
  const discard = iconButton("maskDiscard", "M6 6l12 12M6 18 18 6", () => actions.finish(true), "Esc");
  const done = iconButton("maskDone", "M4 12l5 5L20 6", () => actions.finish(false), "H");
  done.className = "crop-mask-done";
  const count = part("count");
  count.setAttribute("role", "status");
  done.append(count);
  const controls = part("controls");
  controls.append(undo, redo, reset, part("divider"), dock, discard, done);
  const error = part("error");
  error.setAttribute("role", "alert");
  bar.append(choices, settings, controls, error);

  let kind: MaskStyle["kind"] = "blur";
  let invalid = false;

  function choose(tool: MaskStyle["kind"]) {
    kind = tool;
    for (const item of choices.querySelectorAll("button")) {
      item.setAttribute("aria-pressed", String(item.dataset.kind === tool));
    }
    for (const item of colors.querySelectorAll("button")) {
      item.setAttribute("aria-pressed", String(item.dataset.color === color));
    }
    choices.style.setProperty("--solid", color);
    slider.hidden = tool !== "blur";
    colors.hidden = tool !== "solid";
    name.hidden = !slider.hidden || !colors.hidden;
    name.textContent = msg(tool === "content" ? "maskContent" : "maskElement");
    if (!invalid) error.textContent = "";
  }

  function showRadius() {
    value.textContent = strength.value;
    strength.setAttribute("aria-valuetext", strength.value + " px");
  }
  strength.oninput = showRadius;
  showRadius();
  choose(kind);

  return {
    bar, undo, redo,
    moveFocus(backwards: boolean) {
      const controls = [...bar.querySelectorAll<HTMLElement>("button:enabled, input")]
        .filter(node => node.getClientRects().length);
      const current = controls.findIndex(node => node.matches(":focus"));
      const start = controls.findIndex(node => node.matches("[data-kind][aria-pressed=true]"));
      const index = current < 0 ? start : (current + (backwards ? -1 : 1) + controls.length) % controls.length;
      controls[index]?.focus();
    },
    get style(): MaskStyle {
      if (kind === "blur") return { kind, radius: Number(strength.value) };
      if (kind === "solid") return { kind, color };
      return { kind };
    },
    warn(message: "maskChanged" | "maskDragError") {
      if (invalid) return;
      invalid = message === "maskChanged";
      error.textContent = msg(message);
    },
    update(total: number, canUndo: boolean, canRedo: boolean, changed: boolean) {
      undo.disabled = !canUndo;
      redo.disabled = !canRedo;
      reset.disabled = !total;
      count.textContent = total ? String(total) : "";
      count.setAttribute("aria-label", msg("maskCount", String(total)));
      done.dataset.tip = msg("actionTitleWithShortcut", [msg("maskDone"), "H"]) +
        (total ? " · " + msg("maskCount", String(total)) : "");
      invalid = changed;
      error.textContent = changed ? msg("maskChanged") : "";
    }
  };
}
