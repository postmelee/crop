import { getCropMessage as msg, type CropI18nMessageName } from "../../shared/i18n";
import type { MaskStyle } from "../../shared/redaction";
import { isMacLikePlatform } from "./crop-template";

const tools = [
  ["blur", "maskBlur", "maskBlurDetail"],
  ["content", "maskContent", "maskContentDetail"],
  ["element", "maskElement", "maskElementDetail"],
  ["solid", "maskSolid", "maskSolidDetail"]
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

function part(className: string, text = "") {
  const node = document.createElement("span");
  node.className = "crop-mask-" + className;
  node.textContent = text;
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
  button.title ||= msg(label);
  button.setAttribute("aria-label", msg(label));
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

  const header = part("header");
  const count = part("count");
  count.setAttribute("role", "status");
  const undo = iconButton("maskUndo", "M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2",
    actions.undo, mac ? "⌘Z" : "Ctrl+Z");
  const redo = iconButton("maskRedo", "M15 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2",
    actions.redo, mac ? "⇧⌘Z" : "Ctrl+Shift+Z");
  const reset = iconButton("maskReset", "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7", actions.reset);
  reset.className = "crop-mask-reset";
  reset.append(part("reset-label", msg("maskReset")));
  const dock = iconButton("maskMove", "M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5",
    () => bar.classList.toggle("crop-mask-top"));
  const discard = iconButton("maskDiscard", "M6 6l12 12M6 18 18 6", () => actions.finish(true), "Esc");
  header.append(part("title", msg("maskTitle")), count, undo, redo, reset, part("divider"), dock, discard);

  const choices = part("choices");
  const strength = document.createElement("input");
  strength.type = "range";
  strength.min = "3";
  strength.max = "24";
  strength.value = "8";
  strength.setAttribute("aria-label", msg("maskStrength"));
  const value = part("value");
  const slider = part("slider");
  slider.append(msg("maskStrength"), strength, value);
  const colors = part("colors");
  let color: "#000000" | "#ffffff" = "#000000";
  for (const swatch of ["#000000", "#ffffff"] as const) {
    const button = maskButton(swatch === "#000000" ? "maskBlack" : "maskWhite", () => {
      color = swatch;
      choose("solid");
    });
    button.style.setProperty("--swatch", swatch);
    button.dataset.color = swatch;
    colors.append(button);
  }

  for (const [kind, label, detail] of tools) {
    const button = maskButton(label, () => choose(kind));
    button.dataset.kind = kind;
    const sample = part("sample");
    sample.setAttribute("aria-hidden", "true");
    const text = part("label", msg(label));
    text.append(part("detail", msg(detail)));
    button.replaceChildren(sample, text);
    choices.append(button);
  }

  const hint = part("hint");
  hint.setAttribute("role", "status");
  const footer = part("footer");
  const settings = part("settings");
  const next = part("next", msg("maskNext"));
  const done = maskButton("maskDone", () => actions.finish(false), "H");
  done.className = "crop-mask-done";
  done.prepend(icon("M4 12l5 5L20 6"));
  settings.append(slider, colors, next);
  const help = part("help");
  help.append(settings, hint);
  footer.append(help, done);
  bar.append(header, choices, footer);

  let kind: MaskStyle["kind"] = "blur";
  let hasMasks = false;
  let error: CropI18nMessageName | undefined;

  function explain() {
    const domOnly = kind === "content" || kind === "element";
    const text = domOnly ? msg("maskDomHint", mac ? "Option" : "Alt") : msg("maskHint");
    hint.classList.toggle("crop-mask-error", !!error);
    hint.textContent = error ? msg(error) : text + (hasMasks ? " " + msg("maskRemove") : "");
  }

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
    settings.hidden = slider.hidden && colors.hidden;
    if (error === "maskDragError") error = undefined;
    explain();
  }

  function showRadius() {
    value.textContent = strength.value + " px";
    strength.setAttribute("aria-valuetext", value.textContent);
    choices.style.setProperty("--sample-blur", (1 + Number(strength.value) / 8) + "px");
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
      if (error === "maskChanged" || error === message) return;
      error = message;
      explain();
    },
    update(total: number, canUndo: boolean, canRedo: boolean, invalid: boolean) {
      undo.disabled = !canUndo;
      redo.disabled = !canRedo;
      reset.disabled = !total;
      count.textContent = msg("maskCount", String(total));
      hasMasks = total > 0;
      error = invalid ? "maskChanged" : undefined;
      explain();
    }
  };
}
