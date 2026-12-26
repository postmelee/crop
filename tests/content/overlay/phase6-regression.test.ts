import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  getBestRectForElement,
  getElementFromPoint
} from "../../../src/firefox-derived/overlay-helpers";
import {
  getEdgeScrollDelta,
  getEdgeScrollPagePoint
} from "../../../src/content/overlay/edge-scroll";
import {
  createInitialOverlayState,
  transitionOverlayState
} from "../../../src/content/overlay/state-machine";
import {
  rectFromEdges as firefoxRectFromEdges,
  WindowDimensions
} from "../../../src/firefox-derived/window-dimensions";
import { getSourceCropRect } from "../../../src/shared/crop-image";
import {
  clipPageRectToViewport,
  rectFromEdges as sharedRectFromEdges
} from "../../../src/shared/rect";
import {
  asDocument,
  asElement,
  fixtureElement,
  FixtureDocument
} from "../../firefox-derived/dom-fixtures";

const testDir = dirname(fileURLToPath(import.meta.url));
const phase6FixtureHtml = readFileSync(
  resolve(testDir, "../../fixtures/phase6_edge_cases.html"),
  "utf8"
);
const qualityMatrix = readFileSync(
  resolve(testDir, "../../../mydocs/tech/task_m020_8_quality_matrix.md"),
  "utf8"
);
const overlayCss = readFileSync(
  resolve(testDir, "../../../src/content/overlay/preview-content.css"),
  "utf8"
) + readFileSync(
  resolve(testDir, "../../../src/content/overlay/crop-overlay.css"),
  "utf8"
);
const overlayTemplate = readFileSync(
  resolve(testDir, "../../../src/content/overlay/crop-template.ts"),
  "utf8"
);
const overlayRuntime = readFileSync(
  resolve(testDir, "../../../src/content/overlay/crop-overlay.ts"),
  "utf8"
);
const fullPageCaptureRuntime = readFileSync(
  resolve(testDir, "../../../src/content/overlay/full-page-capture.ts"),
  "utf8"
);
const stitchImageRuntime = readFileSync(
  resolve(testDir, "../../../src/shared/stitch-image.ts"),
  "utf8"
);
const firefoxUiAssets = readFileSync(
  resolve(testDir, "../../../src/firefox-derived/screenshots-ui-assets.ts"),
  "utf8"
);
const manifestJson = JSON.parse(
  readFileSync(resolve(testDir, "../../../manifest.json"), "utf8")
) as {
  permissions?: string[];
  host_permissions?: string[];
};
const koLocaleMessages = JSON.parse(
  readFileSync(resolve(testDir, "../../../_locales/ko/messages.json"), "utf8")
) as Record<
  string,
  {
    message?: string;
  }
>;
const overlaySource = `${overlayTemplate}\n${overlayRuntime}`;
const overlayI18nMessageKeys = [
  "overlayCaptureModesLabel",
  "modeVisible",
  "modeFullPage",
  "promptAreaSelectionLabel",
  "promptInstructionMain",
  "promptInstructionSub",
  "actionCopy",
  "actionSave",
  "actionCancel",
  "actionRetry",
  "actionsToolbarLabel",
  "previewDialogLabel",
  "previewImageAlt",
  "previewActionsToolbarLabel",
  "actionTitleWithShortcut",
  "resizeHandleLabel",
  "resizeDirectionNorth",
  "resizeDirectionSouth",
  "resizeDirectionEast",
  "resizeDirectionWest",
  "resizeDirectionNorthEast",
  "resizeDirectionNorthWest",
  "resizeDirectionSouthEast",
  "resizeDirectionSouthWest",
  "copySuccessToast",
  "clipboardUnavailable",
  "captureFailureRetryHint",
  "copyFailureSaveHint",
  "saveFailureRetryHint"
] as const;

describe("Phase 6 overlay regression coverage", () => {
  it("clips a page selection that extends outside every viewport edge before source mapping", () => {
    const viewport = {
      clientWidth: 1000,
      clientHeight: 700,
      scrollX: 300,
      scrollY: 500
    };
    const pageSelection = sharedRectFromEdges(220, 460, 1520, 1280);
    const viewportSelection = clipPageRectToViewport(pageSelection, viewport);

    expect(viewportSelection).toEqual(sharedRectFromEdges(0, 0, 1000, 700));
    if (!viewportSelection) {
      throw new Error("Expected a visible viewport intersection.");
    }

    expect(
      getSourceCropRect({
        viewportCropRect: viewportSelection,
        imageNaturalSize: {
          naturalWidth: 2500,
          naturalHeight: 1750
        },
        viewportCssSize: {
          clientWidth: viewport.clientWidth,
          clientHeight: viewport.clientHeight
        }
      })
    ).toEqual(sharedRectFromEdges(0, 0, 2500, 1750));
  });

  it("keeps zoom-like screenshot mapping stable for fractional CSS crop edges", () => {
    expect(
      getSourceCropRect({
        viewportCropRect: sharedRectFromEdges(123.2, 48.4, 777.8, 333.3),
        imageNaturalSize: {
          naturalWidth: 1875,
          naturalHeight: 1125
        },
        viewportCssSize: {
          clientWidth: 1250,
          clientHeight: 750
        }
      })
    ).toEqual(sharedRectFromEdges(185, 73, 1167, 500));
  });

  it("keeps Always scroll bars source mapping based on the capture viewport width", () => {
    const contentViewport = {
      clientWidth: 1440,
      clientHeight: 982,
      scrollX: 0,
      scrollY: 0
    };
    const captureViewport = {
      clientWidth: 1452,
      clientHeight: 982
    };
    const selectedPageRect = sharedRectFromEdges(36, 288.594, 756, 693.594);
    const viewportSelection = clipPageRectToViewport(selectedPageRect, contentViewport);

    expect(viewportSelection).toEqual(selectedPageRect);
    if (!viewportSelection) {
      throw new Error("Expected image selection to fit inside content viewport.");
    }
    expect(
      getSourceCropRect({
        viewportCropRect: viewportSelection,
        imageNaturalSize: {
          naturalWidth: 1452,
          naturalHeight: 982
        },
        viewportCssSize: captureViewport
      })
    ).toEqual(sharedRectFromEdges(36, 289, 756, 694));
    expect(
      getSourceCropRect({
        viewportCropRect: viewportSelection,
        imageNaturalSize: {
          naturalWidth: 1452,
          naturalHeight: 982
        },
        viewportCssSize: {
          clientWidth: contentViewport.clientWidth,
          clientHeight: contentViewport.clientHeight
        }
      })?.width
    ).toBe(726);
  });

  it("passes capture viewport dimensions to visible crop source mapping", () => {
    expect(overlayRuntime).toContain("function getCaptureViewportCssSize");
    expect(overlayRuntime).toContain("window.innerWidth");
    expect(overlayRuntime).toContain("window.innerHeight");
    expect(overlayRuntime.match(/viewportCssSize: captureViewportCssSize/g)).toHaveLength(2);
  });

  it("passes capture viewport dimensions to tiled stitching and preview source mapping", () => {
    expect(fullPageCaptureRuntime).toContain("captureViewportWidth: win.innerWidth");
    expect(fullPageCaptureRuntime).toContain("captureViewportCssSize: metrics.captureViewportCssSize");
    expect(stitchImageRuntime).toContain("readonly captureViewportCssSize: ViewportCssSize");
    expect(stitchImageRuntime).toContain("input.tiles[0].captureViewportCssSize");
    expect(overlayRuntime.match(/captureViewportCssSize: tile\.captureViewportCssSize/g)).toHaveLength(
      4
    );
    expect(overlayRuntime).not.toContain("viewportCssSize: captureResult.plan.viewportCssSize");
  });

  it("uses the last pointer and latest scroll position for edge auto-scroll drag updates", () => {
    const lastPointer = {
      x: 760,
      y: 590
    };
    const scrollDelta = getEdgeScrollDelta(lastPointer, {
      clientWidth: 800,
      clientHeight: 600
    });

    expect(scrollDelta.active).toBe(true);
    expect(scrollDelta.x).toBeGreaterThan(0);
    expect(scrollDelta.y).toBeGreaterThan(0);
    expect(
      getEdgeScrollPagePoint(lastPointer, {
        scrollX: 120,
        scrollY: 440
      })
    ).toEqual({
      x: 880,
      y: 1030
    });
  });

  it("uses the browser visual rect for transformed elements", () => {
    const viewport = new WindowDimensions({
      clientWidth: 1000,
      clientHeight: 800
    });
    const visualRect = firefoxRectFromEdges(134.25, 80.5, 496.75, 190.25);
    const transformedElement = fixtureElement("div", visualRect);

    expect(
      getBestRectForElement(asElement(transformedElement), {
        windowDimensions: viewport
      })
    ).toEqual(visualRect);
  });

  it("keeps both off-screen ends of a narrow tall element in page coordinates", () => {
    const viewport = new WindowDimensions({
      clientWidth: 800, clientHeight: 600, scrollY: 420, scrollHeight: 2400
    });
    const element = fixtureElement("article", firefoxRectFromEdges(40, -320, 340, 880));
    expect(getBestRectForElement(asElement(element), {
      windowDimensions: viewport,
      coordinateSpace: "page",
      thresholds: { maxDetectWidth: 1000, maxDetectHeight: 700 }
    })).toEqual(firefoxRectFromEdges(40, 100, 340, 1300));
  });

  it("does not auto-select an initial oversized element beyond Firefox thresholds", () => {
    const viewport = new WindowDimensions({
      clientWidth: 1341,
      clientHeight: 900
    });
    const largeElement = fixtureElement("div", firefoxRectFromEdges(0, 0, 1480, 520));

    expect(
      getBestRectForElement(asElement(largeElement), {
        windowDimensions: viewport,
        thresholds: {
          maxDetectWidth: viewport.clientWidth + 100,
          maxDetectHeight: Math.max(viewport.clientHeight + 100, 700)
        }
      })
    ).toBeNull();
  });

  it("clears hover state when a too-large wrapper has no automatic candidate", () => {
    const viewport = new WindowDimensions({
      clientWidth: 800,
      clientHeight: 600
    });
    const previousHover = firefoxRectFromEdges(40, 40, 260, 160);
    const wrapper = fixtureElement("main", firefoxRectFromEdges(0, 0, 1600, 1200));
    const hovering = transitionOverlayState(createInitialOverlayState(), {
      type: "hover",
      rect: previousHover
    });

    const wrapperCandidate = getBestRectForElement(asElement(wrapper), {
      windowDimensions: viewport
    });

    expect(wrapperCandidate).toBeNull();
    expect(
      transitionOverlayState(hovering, {
        type: "hover",
        rect: wrapperCandidate
      })
    ).toEqual(createInitialOverlayState());
  });

  it("keeps table and card candidates selectable inside a too-large wrapper", () => {
    const viewport = new WindowDimensions({
      clientWidth: 800,
      clientHeight: 600
    });
    const wrapper = fixtureElement("main", firefoxRectFromEdges(0, 0, 1600, 1200));
    const infobox = wrapper.append(
      fixtureElement("table", firefoxRectFromEdges(40, -80, 620, 520))
    );
    const card = wrapper.append(
      fixtureElement("article", firefoxRectFromEdges(660, 120, 1040, 340))
    );

    expect(
      getBestRectForElement(asElement(infobox), {
        windowDimensions: viewport
      })
    ).toEqual(firefoxRectFromEdges(40, -80, 620, 520));
    expect(
      getBestRectForElement(asElement(card), {
        windowDimensions: viewport
      })
    ).toEqual(firefoxRectFromEdges(660, 120, 1040, 340));
  });

  it("walks through nested open shadow roots to the deepest hit target", () => {
    const outerHost = fixtureElement("crop-outer", firefoxRectFromEdges(0, 0, 500, 400));
    const innerHost = fixtureElement("crop-inner", firefoxRectFromEdges(40, 40, 320, 260));
    const button = fixtureElement("button", firefoxRectFromEdges(80, 80, 180, 130));
    outerHost.attachShadowElement(innerHost);
    innerHost.attachShadowElement(button);

    const result = getElementFromPoint(
      90,
      90,
      asDocument(new FixtureDocument(outerHost))
    );

    expect(result.element).toBe(asElement(button));
    expect(result.rect).toBeNull();
    expect(result.unsupportedReason).toBeUndefined();
  });

  it("keeps selected resize and keyboard adjustment smoke targets in the fixture", () => {
    for (const fixtureName of [
      "selected-adjustment-section",
      "selected-adjustment-target",
      "selected-adjustment-small-target",
      "selected-adjustment-edge-target"
    ]) {
      expect(phase6FixtureHtml).toContain(`data-crop-fixture="${fixtureName}"`);
    }
  });

  it("keeps full page stitching smoke targets in the fixture", () => {
    for (const fixtureName of [
      "full-page-capture-section",
      "full-page-top-marker",
      "full-page-mid-seam-marker",
      "full-page-horizontal-overflow",
      "full-page-bottom-marker",
      "full-page-fixed-marker",
      "sticky-header",
      "offscreen-large-element"
    ]) {
      expect(phase6FixtureHtml).toContain(`data-crop-fixture="${fixtureName}"`);
    }
  });

  it("keeps selected scroll capture smoke targets and quality criteria", () => {
    for (const fixtureName of [
      "selected-scroll-capture-section",
      "selected-scroll-capture-target",
      "selected-scroll-capture-top-marker",
      "selected-scroll-capture-bottom-marker"
    ]) {
      expect(phase6FixtureHtml).toContain(`data-crop-fixture="${fixtureName}"`);
    }

    expect(phase6FixtureHtml).toContain('data-crop-expected-css-size="1520x920"');
    expect(qualityMatrix).toContain("P6-39");
    expect(qualityMatrix).toContain("selected-scroll-capture-target");
    expect(qualityMatrix).toContain("Task #26");
    expect(qualityMatrix).toContain("Task #66");
  });

  it("keeps selected stitching on minimal scroll without changing full page planning", () => {
    const fullPageCaptureStart = fullPageCaptureRuntime.indexOf(
      "export async function captureFullPageTiles"
    );
    const selectedCaptureStart = fullPageCaptureRuntime.indexOf(
      "export async function capturePageRectTiles"
    );
    const captureLoopStart = fullPageCaptureRuntime.indexOf(
      "async function captureTiles",
      selectedCaptureStart
    );
    const fullPageCaptureBlock = fullPageCaptureRuntime.slice(
      fullPageCaptureStart,
      selectedCaptureStart
    );
    const selectedCaptureBlock = fullPageCaptureRuntime.slice(
      selectedCaptureStart,
      captureLoopStart
    );

    expect(fullPageCaptureBlock).toContain("createFullPageTilePlan(metrics)");
    expect(fullPageCaptureBlock).not.toContain('"minimal-scroll"');
    expect(selectedCaptureBlock).toContain("createPageRectTilePlan(metrics, options.pageRect");
    expect(selectedCaptureBlock).toContain('scrollStrategy: "minimal-scroll"');
    expect(selectedCaptureBlock).toContain("...options.tilePlanOptions");
  });

  it("keeps oversized full page downscale fallback quality criteria", () => {
    expect(qualityMatrix).toContain("P6-40");
    expect(qualityMatrix).toContain("full page oversized downscale fallback");
    expect(qualityMatrix).toContain("Task #35");
    expect(qualityMatrix).toContain("getStitchOutputPixelPlan()");
    expect(qualityMatrix).toContain("maximum canvas size");
  });

  it("keeps first-seen sticky content in the normal flow across full page tiles", () => {
    expect(overlayRuntime).toContain("const restoreSticky = keepStickyInFlow()");
    expect(overlayRuntime).toContain('style.setProperty(edge, "auto", "important")');
    expect(overlayRuntime).toContain("restoreSticky();");
    expect(overlayRuntime).toContain('options.preserveElements && style.position === "sticky"');
  });

  it("suppresses sticky and fixed page chrome for every selected stitching tile", () => {
    const selectedCaptureStart = overlayRuntime.indexOf("const captureSelectedPageRectRegion");
    const visibleViewportStart = overlayRuntime.indexOf("const captureVisibleViewportRegion");
    const selectedCaptureBlock = overlayRuntime.slice(
      selectedCaptureStart,
      visibleViewportStart
    );
    const fullPageCaptureStart = overlayRuntime.indexOf("const captureFullPageRegion");
    const visibleTabCaptureStart = overlayRuntime.indexOf("const captureVisibleTabDataUrl");
    const fullPageCaptureBlock = overlayRuntime.slice(
      fullPageCaptureStart,
      visibleTabCaptureStart
    );

    expect(selectedCaptureBlock).toContain("capturePageRectTiles");
    expect(selectedCaptureBlock).toContain("beforeCaptureTile: (tile) =>");
    expect(selectedCaptureBlock).toContain(
      "collectSelectedCapturePreserveElements(tile.pageRect, host)"
    );
    expect(selectedCaptureBlock).toContain(
      "setCapturePageChromeSuppressed(true, { preserveElements })"
    );
    expect(selectedCaptureBlock).not.toContain("setCapturePageChromeSuppressed(index > 0)");
    expect(selectedCaptureBlock).toContain("setCaptureDocumentChromeSuppressed(true)");
    expect(selectedCaptureBlock).toContain("setCaptureDocumentChromeSuppressed(false)");

    expect(fullPageCaptureBlock).toContain("captureFullPageTiles");
    expect(fullPageCaptureBlock).toContain("setCaptureDocumentChromeSuppressed(true)");
    expect(fullPageCaptureBlock).toContain("setCaptureDocumentChromeSuppressed(false)");
    expect(fullPageCaptureBlock).toContain("setCapturePageChromeSuppressed(index > 0)");
  });

  it("keeps capture scrollbar suppression from collapsing classic scrollbar gutters", () => {
    const captureChromeSuppressionStart = overlayRuntime.indexOf(
      "const setCaptureDocumentChromeSuppressed"
    );
    const capturePageSuppressionStart = overlayRuntime.indexOf(
      "const setCapturePageChromeSuppressed"
    );
    const captureChromeSuppressionBlock = overlayRuntime.slice(
      captureChromeSuppressionStart,
      capturePageSuppressionStart
    );

    expect(captureChromeSuppressionBlock).toContain(
      "scrollbar-color: transparent transparent"
    );
    expect(captureChromeSuppressionBlock).toContain("::-webkit-scrollbar-thumb");
    expect(captureChromeSuppressionBlock).not.toContain("scrollbar-width: none");
    expect(captureChromeSuppressionBlock).not.toContain("display: none !important");
    expect(captureChromeSuppressionBlock).not.toContain("width: 0 !important");
    expect(captureChromeSuppressionBlock).not.toContain("height: 0 !important");
  });

  it("keeps selected capture targets out of page chrome suppression", () => {
    expect(overlayRuntime).toContain("function collectSelectedCapturePreserveElements");
    expect(overlayRuntime).toContain("document.elementsFromPoint(point.x, point.y)");
    expect(overlayRuntime).toContain('host.dataset.cropProbing = "true"');
    expect(overlayRuntime).toContain("function isPreservedCaptureElement");
    expect(overlayRuntime).toContain("element.contains(preserved)");
    expect(overlayRuntime).toContain("preserved.contains(element)");
    expect(overlayRuntime).not.toContain("black tile");
  });

  it("keeps same-origin iframe smoke targets in the fixture", () => {
    for (const fixtureName of [
      "same-document-iframe",
      "iframe-body",
      "iframe-card",
      "iframe-button"
    ]) {
      expect(phase6FixtureHtml).toContain(`data-crop-fixture="${fixtureName}"`);
    }

    expect(phase6FixtureHtml).toContain("Same-origin target");
    expect(phase6FixtureHtml).toContain("crop should select this srcdoc content");
    expect(phase6FixtureHtml).not.toContain("MVP fallback");
  });

  it("keeps too-large wrapper smoke targets in the fixture", () => {
    for (const fixtureName of [
      "too-large-wrapper-section",
      "too-large-wrapper",
      "too-large-wrapper-infobox",
      "too-large-wrapper-card"
    ]) {
      expect(phase6FixtureHtml).toContain(`data-crop-fixture="${fixtureName}"`);
    }

    expect(phase6FixtureHtml).toContain("Wrapper fallback should stay off");
  });

  it("keeps the viewport host above dialogs and invisible during capture", () => {
    expect(overlayRuntime).toContain('closest("dialog:modal")');
    expect(overlayRuntime).toContain('host.popover = "manual"');
    expect(overlayCss).toContain("all: initial !important");
    expect(overlayCss).toMatch(/:host\(\[data-crop-capturing\]\)\s*\{\s*opacity: 0 !important/);
    expect(overlayRuntime).toContain("delete host.dataset.cropCapturing");
  });

  it("keeps the Firefox-style crosshair cursor contract on the overlay surface", () => {
    expect(overlayCss).toContain("cursor: crosshair !important;");
    expect(overlayCss).toContain(':host([data-crop-state="draggingReady"])');
    expect(overlayCss).toContain(':host([data-crop-state="dragging"])');
    expect(overlayCss).toContain("cursor: grabbing !important;");
  });

  it("keeps the viewport frame hidden during selected adjustment states", () => {
    const frameHideRule = /:host\(\[data-crop-state="draggingReady"\]\) \.crop-frame,[\s\S]*?:host\(\[data-crop-state="resizing"\]\) \.crop-frame \{\s*display: none;\s*\}/;

    for (const state of ["draggingReady", "dragging", "selected", "moving", "resizing"]) {
      expect(overlayCss).toContain(`:host([data-crop-state="${state}"]) .crop-frame`);
    }

    expect(overlayCss).toMatch(frameHideRule);
  });

  it("keeps selection mask and highlight in a Firefox-style shared container", () => {
    expect(overlayTemplate).toContain('container.className = "crop-selection-container";');
    expect(overlayTemplate).toContain(
      "selectionMask.container.append(highlight, selectionControls.container);"
    );
    expect(overlayCss).toContain(".crop-selection-container");
    expect(overlayCss).toContain("overflow: clip;");
    expect(overlayCss).toContain(".crop-highlight");
    expect(overlayCss).toContain("position: absolute;");
    expect(overlayCss).toContain(".crop-dim {\n  position: fixed;");
    expect(overlayRuntime).toContain("applyDocumentOverlayPresentation(template.selectionMask.container");
    expect(overlayRuntime).toContain("scrollMinY: -windowDimensions.scrollY");
    expect(overlayRuntime).toContain("const activePageRect");
    expect(overlayRuntime).toContain("const selectionPageRect");
    expect(overlayCss).not.toContain("will-change: transform, width, height;");
    expect(overlayRuntime).toContain('nullRectMode: selectionMaskNullRectMode');
    expect(overlayRuntime).toContain("containerSize: {");
    expect(overlayRuntime).toContain('? "solid"');
  });

  it("keeps action buttons above the selection move layer when they overlap", () => {
    expect(overlayCss).toContain("--crop-layer-highest: 4;");
    expect(overlayCss).toMatch(
      /\.crop-selection-controls \{[\s\S]*?z-index: var\(--crop-layer-high\);[\s\S]*?\}/
    );
    expect(overlayCss).toMatch(/\.crop-actions \{[\s\S]*?z-index: var\(--crop-layer-highest\);/);
  });

  it("paints redactions behind the prompt and keeps the hover outline above them", () => {
    expect(overlayCss).toMatch(/\.crop-masks\s*\{[^}]*z-index:\s*-1;/);
    expect(overlayCss).toMatch(/\.crop-mask-hover\s*\{[^}]*z-index:\s*var\(--crop-layer-lowest\);/);
  });

  it("anchors the redaction toolbar to only one edge at a time", () => {
    expect(overlayCss).not.toMatch(/\.crop-mask-bar\s*\{[^}]*\b(?:top|bottom|inset):/);
    expect(overlayCss).toMatch(/\.crop-mask-bar:not\(\.crop-mask-top\)\s*\{\s*bottom:\s*14px;\s*\}/);
    expect(overlayCss).toMatch(/\.crop-mask-bar\.crop-mask-top\s*\{\s*top:\s*14px;\s*\}/);
  });

  it("uses iframe hit-test rects as parent viewport rects before page conversion", () => {
    expect(overlayRuntime).toContain("viewportRectToPageRect");
    expect(overlayRuntime).toContain("if (hit.rect) {");
    expect(overlayRuntime).toContain("return viewportRectToPageRect(hit.rect, windowDimensions);");
  });

  it("routes user-facing overlay strings through i18n message keys", () => {
    expect(overlayTemplate).toContain('import { getCropMessage');
    expect(overlayRuntime).toContain('import { getCropMessage }');

    for (const key of overlayI18nMessageKeys) {
      expect(overlaySource).toContain(`"${key}"`);
    }

    for (const key of [
      "actionCopy",
      "actionSave",
      "actionCancel",
      "actionRetry",
      "copySuccessToast",
      "promptInstructionMain"
    ]) {
      const koMessage = koLocaleMessages[key]?.message;
      expect(koMessage).toBeTruthy();
      expect(overlaySource).not.toContain(JSON.stringify(koMessage));
    }
  });

  it("offers retry outside the selection toolbar for failed previews", () => {
    expect(overlayTemplate).toContain('modeStatus.setAttribute("role", "alert")');
    expect(overlayTemplate).toContain("modeError.append(modeStatus, retry)");
    expect(overlayRuntime).toContain("template.modeError.hidden = false");
    expect(overlayRuntime).toContain('if (selectedCaptureMode === "visible")');
  });

  it("keeps the copy completion notification Firefox-like and omits it for save", () => {
    expect(overlayRuntime).toContain('message: getCropMessage("copySuccessToast")');
    expect(overlayRuntime).toContain('status: "copied"');
    expect(overlayRuntime).toContain("getCaptureFailureMessage(action)");
    expect(overlayRuntime).toContain("requestAnimationFrame");
    expect(overlayRuntime).toContain('setAttribute("animate", "true")');
    expect(overlayRuntime).not.toContain('status: "saved"');
    expect(overlayTemplate).toContain('toast.id = "confirmation-hint";');
    expect(overlayTemplate).toContain(
      'checkmarkContainer.id = "confirmation-hint-checkmark-animation-container";'
    );
    expect(overlayTemplate).toContain('checkmark.id = "confirmation-hint-checkmark-image";');
    expect(overlayTemplate).toContain('messageContainer.id = "confirmation-hint-message-container";');
    expect(overlayTemplate).toContain('description.id = "confirmation-hint-message";');
    expect(overlayTemplate).not.toContain("crop-toast-close");
    expect(overlayCss).toContain(':host([data-crop-toast-root="true"])');
    expect(overlayCss).toContain(".crop-confirmation-hint");
    expect(overlayCss).toContain("padding: 6px 10px;");
    expect(overlayCss).toContain("border: 1px solid #0060df;");
    expect(overlayCss).toContain("background: #0060df;");
    expect(overlayCss).toContain("font-size: 12px;");
    expect(overlayCss).toContain("font-weight: 400;");
    expect(overlayCss).toContain("line-height: 18px;");
    expect(overlayCss).toContain("width: 14px;");
    expect(overlayCss).toContain("height: 14px;");
    expect(overlayCss).toContain("margin-inline: 7px 0;");
    expect(overlayCss).toContain("steps(18)");
    expect(overlayCss).toContain("300ms");
    expect(overlayCss).toContain("60ms");
    expect(overlayCss).toContain("transform: scale(0.8);");
    expect(overlayCss).toContain("pointer-events: none;");
    expect(overlayCss).not.toContain(".crop-toast-title");
    expect(overlayCss).not.toContain(".crop-toast-close");
  });

  it("keeps Firefox-derived action button icons and focus-visible styling wired", () => {
    expect(firefoxUiAssets).toContain("ACTION_CANCEL_SVG");
    expect(firefoxUiAssets).toContain("ACTION_RELOAD_SVG");
    expect(firefoxUiAssets).toContain("ACTION_COPY_SVG");
    expect(firefoxUiAssets).toContain("ACTION_DOWNLOAD_SVG");
    expect(firefoxUiAssets).toContain("createScreenshotsRetryIconSvg");
    expect(firefoxUiAssets).toContain("createScreenshotsCopyIconSvg");
    expect(firefoxUiAssets).toContain("createScreenshotsDownloadIconSvg");
    expect(overlayCss).toContain(
      "--crop-firefox-button-background-color: color-mix(in srgb, currentColor 7%, transparent);"
    );
    expect(overlayCss).toContain("--crop-firefox-primary-background-color: #5abad7;");
    expect(overlayCss).toContain('.crop-action[data-crop-focus-visible="true"]');
    expect(overlayCss).toContain("outline: 2px solid var(--crop-firefox-focus-outline-color);");
  });

  it("isolates preview pixels and ignores synthetic capture commands", () => {
    expect(overlayTemplate).toContain('surface.attachShadow({ mode: "closed" })');
    expect(overlayTemplate).toContain("content.append(style, image, tiled);");
    expect(overlayTemplate).not.toContain("surface.append(image, tiled)");
    expect(overlayRuntime).not.toContain("__cropLastCaptureResult");
    for (const handler of ["handleKeyDown", "handleClick"]) {
      const start = overlayRuntime.indexOf(`const ${handler} =`);
      expect(start).toBeGreaterThan(0);
      expect(overlayRuntime.slice(start, start + 130)).toContain("if (!event.isTrusted) return;");
    }
  });

  it("wires full page mode to a Firefox-style capture preview pipeline", () => {
    expect(overlayTemplate).toContain('label: getCropMessage("modeFullPage")');
    expect(overlayTemplate).toContain('mode: "full-page"');
    expect(overlayTemplate).not.toContain('mode: "full-page",\n    disabled: true');
    expect(overlayTemplate).toContain('container.className = "crop-preview";');
    expect(overlayTemplate).toContain('dialog.className = "crop-preview-dialog";');
    expect(overlayTemplate).toContain('createActionButton("retry", true)');
    expect(overlayTemplate).toContain("getActionTitle(action, label)");
    expect(overlayTemplate).toContain('getCropMessage("actionTitleWithShortcut"');
    expect(overlayTemplate).toContain('getAccelShortcut("C")');
    expect(overlayTemplate).toContain('getAccelShortcut("S")');
    expect(overlayTemplate).toContain('isMacLikePlatform() ? "esc" : "Esc"');
    expect(overlayTemplate).toContain("createScreenshotsRetryIconSvg");
    expect(overlayTemplate).not.toContain("function createRetryIconSvg");
    expect(overlayTemplate).toContain('image.className = "crop-preview-image";');
    expect(overlayTemplate).toContain('tiled.className = "crop-preview-tiled";');
    expect(overlayCss).toContain(".crop-preview");
    expect(overlayCss).toContain(".crop-preview-dialog");
    expect(overlayCss).toContain("--crop-preview-backdrop-block: clamp(32px, 6vh, 72px);");
    expect(overlayCss).toContain("align-items: center;");
    expect(overlayCss).toContain("--crop-preview-backdrop-inline: clamp(64px, 10vw, 144px);");
    expect(overlayCss).toContain(
      "--crop-preview-backdrop-block-start: var(--crop-preview-backdrop-block);"
    );
    expect(overlayCss).toContain(
      "--crop-preview-backdrop-block-end: var(--crop-preview-backdrop-block);"
    );
    expect(overlayCss).toContain("--crop-preview-dialog-max-width: 1280px;");
    expect(overlayCss).toContain("--crop-preview-dialog-max-height: 820px;");
    expect(overlayCss).toContain("--crop-preview-dialog-available-height: min(");
    expect(overlayCss).toContain("--crop-preview-footer-block-size: 46px;");
    expect(overlayCss).toContain(
      "padding: var(--crop-preview-backdrop-block-start) var(--crop-preview-backdrop-inline)"
    );
    expect(overlayCss).toContain("var(--crop-preview-backdrop-block-end);");
    expect(overlayCss).toContain("var(--crop-preview-dialog-max-width)");
    expect(overlayCss).toContain(
      "calc(100vw - var(--crop-preview-backdrop-inline) - var(--crop-preview-backdrop-inline))"
    );
    expect(overlayCss).toContain("var(--crop-preview-dialog-max-height)");
    expect(overlayCss).toContain(
      "100vh - var(--crop-preview-backdrop-block-start) -"
    );
    expect(overlayCss).toContain("--crop-preview-inline-padding: 24px;");
    expect(overlayCss).toContain(
      "padding: 0 var(--crop-preview-inline-padding) var(--crop-preview-inline-padding);"
    );
    expect(overlayCss).toContain("min-height: var(--crop-preview-footer-block-size);");
    expect(overlayCss).toContain("padding: 8px var(--crop-preview-inline-padding) 6px;");
    expect(overlayCss).toContain(
      ':host([data-crop-capture-mode="visible"]) .crop-preview-dialog'
    );
    expect(overlayCss).toContain("height: auto;");
    expect(overlayCss).toContain("max-height: var(--crop-preview-dialog-available-height);");
    expect(overlayCss).toContain("flex: 0 1 auto;");
    expect(overlayCss).toContain(
      "var(--crop-preview-dialog-available-height) - var(--crop-preview-footer-block-size)"
    );
    expect(overlayCss).toContain(
      "var(--crop-preview-dialog-available-height) - var(--crop-preview-footer-block-size) -"
    );
    expect(overlayCss).toContain("var(--crop-preview-inline-padding)");
    expect(overlayCss).toContain("--crop-preview-backdrop-inline: 16px;");
    expect(overlayCss).toContain("--crop-preview-backdrop-block: 16px;");
    expect(overlayCss).toContain("background: #44414f;");
    expect(overlayCss).toContain(':host([data-crop-capture-mode="visible"]) .crop-preview-surface');
    expect(overlayCss).toContain("overflow: hidden;");
    expect(overlayCss).toContain("object-fit: contain;");
    expect(overlayCss).toMatch(/\.crop-preview \{[\s\S]*?cursor: auto;/);
    expect(overlayCss).toContain(".crop-preview-image");
    expect(overlayCss).toContain(".crop-preview-image[hidden]");
    expect(overlayCss).toContain(".crop-preview-tiled");
    expect(overlayCss).toContain(".crop-preview-tiled-layer");
    expect(overlayCss).toContain(".crop-preview-tile");
    expect(overlayCss).toContain(".crop-preview-tile-image");
    expect(overlayCss).toContain('crop-preview-tiled[hidden]');
    expect(overlayCss).toContain(".crop-preview-actions");
    expect(overlayCss).toContain(".crop-preview-actions .crop-action-group");
    expect(overlayCss).toContain(".crop-preview-actions .crop-action");
    expect(overlayCss).toContain(".crop-mode-button--full-page");
    expect(overlayCss).toContain("background: #0060df;");
    expect(overlayCss).toContain("background: #0250bb;");
    expect(overlayCss).toContain("background: #054096;");
    expect(overlayCss).toContain("overscroll-behavior: contain;");
    expect(overlayRuntime).toContain('type CaptureMode = "visible" | "full-page";');
    expect(overlayRuntime).toContain("getCropModeFromEvent");
    expect(overlayRuntime).toContain("handleWheel");
    expect(overlayRuntime).toContain("isPreviewScrollableEvent");
    expect(overlayRuntime).toContain("isPreviewBackdropEvent");
    expect(overlayRuntime).toContain("getPreviewKeyboardAction");
    expect(overlayRuntime).toContain("getCaptureKeyboardAction");
    expect(overlayRuntime).toContain("selectedShortcutAction");
    expect(overlayRuntime).toContain("startCaptureAction(selectedShortcutAction)");
    expect(overlayRuntime).toContain("shouldIgnoreCaptureKeyboardTarget");
    expect(overlayRuntime).toContain("getAccelKey(event)");
    expect(overlayRuntime).toContain('case "c":');
    expect(overlayRuntime).toContain('case "s":');
    expect(overlayRuntime).toContain("interface CaptureOverlayVisibilityOptions");
    expect(overlayRuntime).toContain("keepHiddenOnSuccess: true");
    expect(overlayRuntime).toContain("if (!visibilityOptions.keepHiddenOnSuccess || !completed)");
    expect(overlayRuntime).toContain('action === "retry"');
    expect(overlayRuntime).toContain("startVisibleViewportPreview");
    expect(overlayRuntime).toContain("startFullPagePreview");
    expect(overlayRuntime).toContain("startPreviewAction");
    expect(overlayRuntime).toContain("setPreviewCaptureResult");
    expect(overlayRuntime).toContain("captureVisibleViewportRegion");
    expect(overlayRuntime).toContain("getViewportRect(viewport)");
    expect(overlayRuntime).toContain("isPageRectFullyInsideViewport");
    expect(overlayRuntime).toContain("captureSelectedPageRectRegion");
    expect(overlayRuntime).toContain("capturePageRectTiles");
    expect(overlayRuntime).toContain("setModeCapturePending");
    expect(overlayCss).toContain('[data-crop-mode-capture-pending="true"]');
    expect(overlayRuntime).toContain("captureFullPageTiles");
    expect(overlayRuntime).toContain("stitchCapturedTiles");
    expect(overlayRuntime).toContain("captureFullPageRegion");
    expect(overlayRuntime).toContain('kind: "single-image"');
    expect(overlayRuntime).toContain('kind: "tiled"');
    expect(overlayRuntime).toContain("renderTiledPreviewModel");
    expect(overlayRuntime).toContain("getTiledPreviewDisplayScale");
    expect(overlayRuntime).toContain("getStitchPreviewTileLayout");
    expect(overlayRuntime).toContain('host.dataset.cropPreviewRenderer = "tiled";');
    expect(overlayRuntime).toContain('host.dataset.cropPreviewRenderer = "image";');
    expect(overlayRuntime).toContain("template.preview.image.hidden = true");
    expect(overlayRuntime).toContain("template.preview.tiled.dataset.cropTileCount");
    expect(overlayRuntime).toContain("template.preview.tiled.dataset.cropPreviewScale");
    expect(overlayRuntime).toContain('tileLayer.className = "crop-preview-tiled-layer";');
    expect(overlayRuntime).toContain("tileLayer.style.transform");
    expect(overlayRuntime).toContain("tileLayout.imageRect.width");
    expect(overlayRuntime).toContain("downscaled: stitchResult.downscaled");
    expect(overlayRuntime).toContain("downscaleRatio: stitchResult.downscaleRatio");
    expect(overlayRuntime).toContain("outputScale: stitchResult.outputScale");
    expect(overlayRuntime).toContain("sourceScale: stitchResult.sourceScale");
    expect(overlayRuntime).toContain("setCaptureDocumentChromeSuppressed");
    expect(overlayRuntime).toContain("setCaptureScrollBehaviorDisabled");
    expect(overlayRuntime).toContain("beforeCaptureTile");
    expect(overlayRuntime).toContain("afterCaptureTile");
    expect(overlayRuntime).toContain("setCapturePageChromeSuppressed(index > 0)");
    expect(overlayRuntime).toContain("collectFullPageChromeElements");
    expect(overlayRuntime).toContain('style.position !== "fixed" && !suppressSticky');
    expect(overlayRuntime).toContain("host.dataset.cropCaptureMode = result.mode;");
    expect(overlayRuntime).toContain("host.dataset.cropCaptureTileCount");
    expect(overlayRuntime).toContain("host.dataset.cropCaptureDownscaled");
    expect(overlayRuntime).toContain("host.dataset.cropCaptureDownscaleRatio");
    expect(overlayRuntime).not.toContain("getFullPageBounds");

    const previewPendingStart = overlayRuntime.indexOf("const setPreviewPending");
    const previewPendingEnd = overlayRuntime.indexOf("const setPreviewStatus");
    const previewPendingBlock = overlayRuntime.slice(previewPendingStart, previewPendingEnd);

    expect(previewPendingBlock).toContain('setAttribute("aria-busy", "true")');
    expect(previewPendingBlock).not.toContain("button.disabled");
  });

  it("keeps preview Copy and Save actions tied to the stitched PNG dataUrl", () => {
    const previewActionStart = overlayRuntime.indexOf("const performPreviewAction");
    const previewActionEnd = overlayRuntime.indexOf("const recordCaptureSuccess");
    const previewActionBlock = overlayRuntime.slice(previewActionStart, previewActionEnd);

    expect(previewActionBlock).toContain("writePngDataUrlToClipboard(result.dataUrl)");
    expect(previewActionBlock).toContain("requestPngDownload(result.dataUrl, masks.masks.length ? \"\" : document.title)");
    expect(previewActionBlock).not.toContain("previewModel");
    expect(previewActionBlock).not.toContain("template.preview");
  });

  it("keeps tiled preview model out of selected visible capture actions", () => {
    const selectedCaptureStart = overlayRuntime.indexOf("const captureVisibleSelectedRegion");
    const selectedCaptureEnd = overlayRuntime.indexOf("const captureSelectedPageRectRegion");
    const selectedCaptureBlock = overlayRuntime.slice(selectedCaptureStart, selectedCaptureEnd);
    const pageRectCaptureStart = overlayRuntime.indexOf("const captureSelectedPageRectRegion");
    const pageRectCaptureEnd = overlayRuntime.indexOf("const captureVisibleViewportRegion");
    const pageRectCaptureBlock = overlayRuntime.slice(pageRectCaptureStart, pageRectCaptureEnd);

    expect(selectedCaptureBlock).not.toContain("previewModel");
    expect(pageRectCaptureBlock).not.toContain("previewModel");
    expect(selectedCaptureBlock).not.toContain('kind: "tiled"');
    expect(pageRectCaptureBlock).not.toContain('kind: "tiled"');
  });

  it("dismisses preview only from direct backdrop clicks", () => {
    const actionIndex = overlayRuntime.indexOf("const action = getCropActionFromEvent(event);");
    const modeIndex = overlayRuntime.indexOf("const mode = getCropModeFromEvent(event);");
    const backdropIndex = overlayRuntime.indexOf(
      "if (previewCaptureResult && !pendingCapture && isPreviewBackdropEvent(event))"
    );
    const overlayEventIndex = overlayRuntime.indexOf(
      "if (isCropOverlayEvent(event, host))",
      backdropIndex
    );
    const documentClickIndex = overlayRuntime.indexOf(
      "if (suppressNextDocumentClick)",
      backdropIndex
    );

    expect(actionIndex).toBeGreaterThanOrEqual(0);
    expect(modeIndex).toBeGreaterThan(actionIndex);
    expect(backdropIndex).toBeGreaterThan(modeIndex);
    expect(overlayEventIndex).toBeGreaterThan(backdropIndex);
    expect(documentClickIndex).toBeGreaterThan(overlayEventIndex);

    const backdropBlock = overlayRuntime.slice(backdropIndex, overlayEventIndex);
    expect(backdropBlock).toContain("event.preventDefault();");
    expect(backdropBlock).toContain("event.stopPropagation();");
    expect(backdropBlock).toContain("requestClose();");

    const backdropHelperStart = overlayRuntime.indexOf("function isPreviewBackdropEvent");
    const backdropHelperEnd = overlayRuntime.indexOf(
      "function isCropOverlayElement",
      backdropHelperStart
    );
    const backdropHelper = overlayRuntime.slice(backdropHelperStart, backdropHelperEnd);

    expect(backdropHelper).toContain("const [eventTarget] = event.composedPath();");
    expect(backdropHelper).toContain('eventTarget.classList.contains("crop-preview")');
    expect(backdropHelper).not.toContain("some(");
    expect(overlayRuntime).toContain("startPreviewAction(action)");
    expect(overlayRuntime).toContain("isPreviewScrollableEvent");
  });

  it("keeps the mode toolbar inside the page viewport below browser chrome", () => {
    expect(overlayCss).toMatch(/\.crop-mode-toolbar \{[\s\S]*?position: fixed;[\s\S]*?top: 8px;/);
    expect(overlayCss).not.toContain("top: -8px;");
  });

  it("keeps MVP extension permissions free of debugger and all-url host access", () => {
    expect(manifestJson.permissions ?? []).not.toContain("debugger");
    expect(manifestJson.permissions ?? []).not.toContain("<all_urls>");
    expect(manifestJson.host_permissions ?? []).not.toContain("<all_urls>");
  });
});
