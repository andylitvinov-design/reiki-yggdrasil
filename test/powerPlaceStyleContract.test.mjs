import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import {
  innerFieldScaleValue,
  innerFieldWidthDesktop,
  innerFieldWidthMobile
} from "../src/lib/powerPlaceStyleContract.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const cssSource = readFileSync(join(__dir, "../src/profileMandalaWorkspace.css"), "utf8");
const symbolLibrarySource = readFileSync(join(__dir, "../src/data/powerPlaceSymbolLibrary.js"), "utf8");

// ─── innerFieldScaleValue ────────────────────────────────────────────────────

assert.equal(innerFieldScaleValue(undefined), 78, "default scale should be 78");
assert.equal(innerFieldScaleValue("bad"), 78, "non-numeric should return default 78");
assert.equal(innerFieldScaleValue(48), 48, "min clamp at 48");
assert.equal(innerFieldScaleValue(20), 48, "below min clamps to 48");
assert.equal(innerFieldScaleValue(96), 96, "96 passes through without clamping");
assert.equal(innerFieldScaleValue(100), 100, "100 now within new max 145");
assert.equal(innerFieldScaleValue(145), 145, "max now 145");
assert.equal(innerFieldScaleValue(200), 145, "above 145 clamps to 145");
assert.equal(innerFieldScaleValue("92"), 92, "string value parsed correctly");

// ─── innerFieldWidthDesktop — no 440px cap ───────────────────────────────────

const desktopW96 = innerFieldWidthDesktop(96);
assert.ok(!desktopW96.includes("440px"), "desktop width must not contain 440px cap");
assert.ok(desktopW96.startsWith("calc("), "desktop width should be a calc()");
assert.ok(desktopW96.includes("clamp(34px"), "desktop width uses desktop panel padding clamp");

const desktopW78 = innerFieldWidthDesktop(78);
assert.ok(!desktopW78.includes("440px"), "default-scale desktop width must not contain 440px cap");

// ─── innerFieldWidthMobile ───────────────────────────────────────────────────

const mobileW96 = innerFieldWidthMobile(96);
assert.ok(!mobileW96.includes("440px"), "mobile width must not contain 440px cap");
assert.ok(mobileW96.includes("clamp(28px"), "mobile width uses mobile panel padding clamp");

// ─── Padding compensation math ───────────────────────────────────────────────
// At scale S, coeff = S/100*2. At S=96: coeff=1.9200. Verify the string is correct.

const w96 = innerFieldWidthDesktop(96);
assert.ok(w96.includes("96%"), "96% of content-box in the expression");
assert.ok(w96.includes("1.9200"), "coefficient 1.9200 (= 96/100*2) in the expression");

const w48 = innerFieldWidthDesktop(48);
assert.ok(w48.includes("48%"), "48% of content-box in the expression");
assert.ok(w48.includes("0.9600"), "coefficient 0.9600 (= 48/100*2) in the expression");

// ─── CSS: chess cover-none uses neutral background, not gold ─────────────────

const chessNoneBlock = (() => {
  const start = cssSource.indexOf(".power-place-chess.cover-none {");
  const end = cssSource.indexOf("}", start);
  return cssSource.slice(start, end + 1);
})();

assert.ok(chessNoneBlock.length > 0, "chess cover-none rule must exist");
assert.ok(!chessNoneBlock.includes("0.18"), "chess cover-none must not use the old transparent 0.18 value");

// Verify the cell neutralization rules exist
assert.ok(
  cssSource.includes(".power-place-chess.cover-none .power-place-chess__cell.is-dark"),
  "chess cover-none must override is-dark cell background"
);
assert.ok(
  cssSource.includes(".power-place-chess.cover-none .power-place-chess__cell.is-light"),
  "chess cover-none must override is-light cell background"
);

// ─── CSS: square border-radius override applied to all inner surfaces ─────────
// The dynamic style in ProfileLitePowerPlaceModule applies border-radius via
// CSS variables (centerShape→centerRadius). Verify the CSS file does not set
// !important border-radius 50% on inner surfaces without being overrideable.
// (Checking the per-format rules don't carry !important that would block override.)

const zodiacRule = (() => {
  const idx = cssSource.indexOf(".zodiacMandalaSheet {");
  const end = cssSource.indexOf("}", idx);
  return idx >= 0 ? cssSource.slice(idx, end + 1) : "";
})();
assert.ok(!zodiacRule.includes("border-radius: 50% !important"), "zodiacMandalaSheet border-radius must not be !important so dynamic override can win");

const starRule = (() => {
  const idx = cssSource.indexOf(".starMandalaSheet {");
  const end = cssSource.indexOf("}", idx);
  return idx >= 0 ? cssSource.slice(idx, end + 1) : "";
})();
assert.ok(!starRule.includes("border-radius: 50% !important"), "starMandalaSheet border-radius must not be !important");

// ─── CSS: has-custom-inner-cover wires background display ────────────────────

assert.ok(
  cssSource.includes(".profileLitePowerPlace .has-custom-inner-cover"),
  "has-custom-inner-cover class must be defined for user inner images"
);
assert.ok(
  cssSource.includes("background-size: cover") && cssSource.includes("background-repeat: no-repeat"),
  "has-custom-inner-cover must set cover sizing and repeat"
);

const outerContainFitBlock = (() => {
  const idx = cssSource.indexOf(".profileLitePowerPlace .powerMandalaPanel.has-custom-outer-cover.outer-cover-fit-contain {");
  const end = cssSource.indexOf("}", idx);
  return idx >= 0 ? cssSource.slice(idx, end + 1) : "";
})();

assert.ok(outerContainFitBlock, "outer cover contain-fit selector must be defined");
assert.ok(outerContainFitBlock.includes("background-size: auto, contain, auto"), "contain-fit outer covers must size only the image layer as contain");
assert.ok(outerContainFitBlock.includes("background-repeat: no-repeat"), "contain-fit outer covers must not repeat the image");
assert.ok(outerContainFitBlock.includes("background-position: center, center, center"), "contain-fit outer covers must stay centered");

const globalBackgroundSizeContainRules = [...cssSource.matchAll(/(^|\n)([^{}]+)\{[^{}]*background-size:\s*contain/g)]
  .map((match) => match[2].trim())
  .filter((selector) => selector.includes("powerMandalaPanel"))
  .filter((selector) => !selector.includes("outer-cover-fit-contain"));
assert.deepEqual(globalBackgroundSizeContainRules, [], "powerMandalaPanel background-size contain must stay scoped to outer-cover-fit-contain");

// ─── Dynamic style: inner field uses absolute centering (no top/left bias) ────
// The dynamic CSS in ProfileLitePowerPlaceModule must use position:absolute +
// translate(-50%,-50%) so the inner surface expands symmetrically from center.

const moduleSource = readFileSync(join(__dir, "../src/pages/profile-lite/ProfileLitePowerPlaceModule.jsx"), "utf8");
const moduleBaseSource = readFileSync(join(__dir, "../src/pages/profile-lite/ProfileLitePowerPlaceModuleBase.jsx"), "utf8");
const legacyProfileSource = readFileSync(join(__dir, "../src/pages/ProfilePage.jsx"), "utf8");
const layoutFinalFixSource = readFileSync(join(__dir, "../public/profile-lite-layout-final-fix.js"), "utf8");
const mobileFieldBoostSource = readFileSync(join(__dir, "../public/profile-power-place-mobile-field-boost.js"), "utf8");

assert.ok(
  moduleSource.includes("position: absolute !important") && moduleSource.includes("translate(-50%, -50%)"),
  "inner field must use position:absolute with translate(-50%,-50%) for symmetric centering"
);

assert.ok(
  !moduleSource.includes("justify-self: center !important"),
  "inner field must not use justify-self:center (causes left-bias when overflowing content-box)"
);

// ─── Dynamic style: inner image uses CSS variable so !important cover-none can be overridden ──

assert.ok(
  moduleSource.includes("--power-inner-cover-image"),
  "dynamic style must define --power-inner-cover-image CSS variable"
);

assert.ok(
  moduleSource.includes("innerCoverZoom") && moduleSource.includes("outerCoverZoom"),
  "dynamic style must carry inner/outer cover zoom values for preview/export parity"
);

assert.ok(
  moduleSource.includes("background-size: calc(100% * ${innerCoverZoom}) auto !important"),
  "inner cover image must use the persisted cover zoom in generated preview/export CSS"
);

assert.ok(
  moduleSource.includes("background-size: calc(100% * ${outerCoverZoom}) auto !important"),
  "outer cover image must use the persisted cover zoom in generated preview/export CSS"
);

assert.ok(
  moduleSource.includes("background-image: var(--power-inner-cover-image, none) !important"),
  "dynamic style must apply CSS variable as background-image with !important to override cover-none"
);

assert.ok(
  moduleSource.includes(".powerPlacePdfOnlyArea .has-custom-inner-cover"),
  "print area must also receive has-custom-inner-cover CSS variable override"
);

// ─── Power Place brand mark: constructor labels stay out of substrate/PDF ────

assert.ok(
  moduleBaseSource.includes('<div className="powerPlaceMentalicaBrand" aria-hidden="true">Mentalica</div>'),
  "constructor preview panel must render the Mentalica brand mark inside the substrate"
);

assert.ok(
  cssSource.includes(".powerPlaceMentalicaBrand") &&
    cssSource.includes(".powerPlacePdfOnlyArea .powerMandalaPanel > .powerPlaceMentalicaBrand") &&
    cssSource.includes("bottom: clamp("),
  "Mentalica brand mark must be positioned in the lower-left substrate area for preview and PDF"
);

assert.ok(
  !moduleSource.includes("CONSTRUCTOR_LABELS") && !moduleSource.includes("powerPlaceExternalTitle"),
  "wrapper must not portal constructor labels as an external preview/export title"
);

assert.ok(
  !layoutFinalFixSource.includes("powerPlaceExternalTitle") &&
    layoutFinalFixSource.includes(".powerPlacePdfOnlyArea .powerMandalaPanel > .powerPlaceMentalicaBrand"),
  "runtime layout fix must not preserve external constructor titles and must support the PDF brand mark"
);

assert.doesNotMatch(
  moduleBaseSource,
  /<div className="powerPrintMeta">[\s\S]*?formatLabel\(compositionDraft\.constructor_type\)[\s\S]*?<\/div>/,
  "powerPrintMeta must not render constructor labels on the substrate"
);

assert.ok(
  legacyProfileSource.includes('<div className="powerPlaceMentalicaBrand" aria-hidden="true">Mentalica</div>') &&
    legacyProfileSource.includes("<p><b>Бренд:</b> Mentalica</p>"),
  "legacy ProfilePage preview/export must use Mentalica instead of constructor labels"
);

assert.doesNotMatch(
  legacyProfileSource,
  /<div className="powerPrintMeta">[\s\S]*?constructorTypeLabel\(constructorType\)[\s\S]*?<\/div>/,
  "legacy ProfilePage substrate must not render constructor labels in powerPrintMeta"
);

// Every constructor shares one decorative brand mark on the printed panel.
for (const [name, source] of [["lite", moduleBaseSource], ["legacy", legacyProfileSource]]) {
  assert.equal((source.match(/className="powerPlaceMentalicaBrand"/g) || []).length, 1,
    `${name} preview must have exactly one shared watermark`);
  assert.doesNotMatch(source, /<span>ЗОДИАК<\/span>|<span>мандала места силы<\/span>/,
    `${name} constructor substrates must not contain format words`);
  assert.match(source, /<div className="zodiacClockFace" aria-hidden="true" \/>/,
    `${name} must retain the zodiac guide without text`);
}
const watermarkStyle = cssSource.match(/\.powerPlaceMentalicaBrand\s*\{([^}]+)\}/)?.[1] ?? "";
for (const declaration of ["position: absolute", "pointer-events: none", "left: clamp(", "bottom: clamp(", "letter-spacing: 0.12em", "print-color-adjust: exact"]) {
  assert.ok(watermarkStyle.includes(declaration), `watermark should preserve ${declaration}`);
}
assert.match(watermarkStyle, /color: rgba\(116, 84, 57, 0\.32\)/,
  "watermark should use the intended low-opacity warm brown");

// ─── Dynamic style: center photos preserve source proportions ────────────────

assert.ok(
  !moduleSource.includes("background-size: calc(100% * var(--power-center-image-scale, 1)) calc(100% * var(--power-center-image-scale, 1)) !important"),
  "center photos must not force both background-size axes because that stretches client images"
);

assert.ok(
  moduleSource.includes("background-size: calc(100% * var(--power-center-image-scale, 1)) auto !important"),
  "center photos must use proportional single-axis background-size"
);

assert.ok(
  moduleSource.includes("CENTER_FRAME_SCALE_REF_KEY = \"__center_frame_scale\""),
  "center frame scale must use a dedicated object_refs key"
);

assert.ok(
  moduleSource.includes("--power-center-frame-scale"),
  "dynamic style must expose a center frame scale CSS variable"
);

assert.ok(
  moduleSource.includes("return Math.min(4, Math.max(0.65, parsed))"),
  "export/dynamic wrapper must clamp center image scale to the enlarged max 4"
);

assert.ok(
  moduleSource.includes("return Math.min(3.7, Math.max(0.72, parsed))"),
  "export/dynamic wrapper must clamp center frame scale to the enlarged max 3.7"
);

assert.ok(
  moduleBaseSource.includes("return Math.min(1.85, Math.max(0.35, scale))"),
  "constructor preview must allow outer mandala windows down to 0.35 scale"
);

assert.ok(
  moduleBaseSource.includes('label: "Размер окон", value: sourceSlotScale, min: "0.35", max: "1.85"'),
  "source slot slider min must match the smaller outer mandala minimum"
);

assert.ok(
  moduleBaseSource.includes('label: "Размер центра", value: centerFrameScale, min: "0.72", max: "3.7"'),
  "center frame slider max must match the enlarged center range"
);

assert.ok(
  moduleBaseSource.includes('label: "Масштаб фото", value: centerImageScale, min: "0.65", max: "4"'),
  "center photo scale slider max must match the enlarged photo range"
);

assert.ok(
  moduleSource.includes("width: calc(34% * var(--power-center-frame-scale, 1)) !important"),
  "center frame scale must resize the regular center window width, not only the photo background"
);

assert.ok(
  moduleSource.includes("aspect-ratio: 9 / 19.5 !important"),
  "vertical and rectangle outer fields should use the safe 9 / 19.5 ratio"
);

assert.ok(
  cssSource.includes("background-size: calc(100% * var(--power-center-image-scale, 1)) auto"),
  "photo scale should resize background image content proportionally with a single-axis size"
);

// ─── Motion mode CSS contract ────────────────────────────────────────────────

for (const selector of [
  ".powerPlaceMotionLayer",
  ".powerPlaceMotionPhoto",
  ".powerPlaceMotionPhoto--count-4",
  ".powerPlaceMotionControls",
  ".powerPlaceVideoControls",
  ".powerPlaceVideoHint"
]) {
  assert.ok(cssSource.includes(selector), `${selector} must be defined for Power Place video mode`);
}

const motionLayerBlock = (() => {
  const idx = cssSource.indexOf(".profileLitePowerPlace .powerPlaceMotionLayer {");
  const end = cssSource.indexOf("}", idx);
  return idx >= 0 ? cssSource.slice(idx, end + 1) : "";
})();

assert.ok(motionLayerBlock.includes("position: absolute"), "motion layer must be absolute inside the mandala sheet");
assert.ok(motionLayerBlock.includes("pointer-events: none"), "motion layer must not block center editing, drag/drop, slots, save, or print actions");
assert.ok(motionLayerBlock.includes("overflow: visible"), "motion layer must have overflow:visible so copies positioned near the boundary are not clipped");
assert.ok(cssSource.includes("@media (prefers-reduced-motion: reduce)") && cssSource.includes("transition: none"), "motion photos should disable transitions for reduced motion");
assert.ok(cssSource.includes("@media (max-width: 640px)") && cssSource.includes(".profileLitePowerPlace .powerPlaceMotionPhoto"), "motion photos should have mobile sizing rules");

// ─── Symbol library and scoped mobile picker CSS ─────────────────────────────

for (const selector of [
  ".powerSymbolLibraryPanel",
  ".powerSymbolLibraryHeader",
  ".powerSymbolLibraryModeToggle",
  ".powerSymbolLibraryGrid",
  ".powerSymbolLibraryItem",
  ".powerSymbolLibraryThumb",
  ".powerSymbolLibraryEmpty",
  ".imagePickerSourceGroups",
  ".imagePickerSourceButton",
  ".imagePickerSecondLevel",
  ".profileLiteImagePickerCloseButton"
]) {
  assert.ok(cssSource.includes(selector), `${selector} must be defined for the symbol library / picker UX`);
}

assert.ok(
  cssSource.includes(".powerSymbolLibraryModeToggle button.active"),
  "symbol library mode toggle must have an active state"
);

const baseModuleSource = readFileSync(join(__dir, "../src/pages/profile-lite/ProfileLitePowerPlaceModuleBase.jsx"), "utf8");

assert.ok(
  baseModuleSource.includes("const [libraryMode, setLibraryMode] = useState(\"symbols\")"),
  "symbol library must default to symbols mode"
);

assert.ok(
  baseModuleSource.includes("Фоны вставляются во внешний фон места силы."),
  "background library mode must show the requested RU hint"
);

assert.ok(
  baseModuleSource.includes("assignPowerPlaceSlotImage(\"cover_ref.outer\""),
  "background library clicks must target the outer cover ref"
);

assert.ok(
  baseModuleSource.includes("outerCoverFitClassName") && baseModuleSource.includes("outer-cover-fit-contain"),
  "outer cover contain fit metadata must add a panel class"
);

assert.ok(
  baseModuleSource.includes("coverFitValue(item?.fit || item?.cover_fit || item?.coverFit)"),
  "cover image assignment must preserve contain fit metadata from library items"
);

assert.ok(
  baseModuleSource.includes("payload.type === \"power-place-background\" && slotKey !== \"cover_ref.outer\""),
  "background drag payloads must not be dropped into regular mini-mandala slots"
);

const pickerGridBlock = (() => {
  const idx = cssSource.indexOf(".profileLiteImagePickerGrid {");
  const end = cssSource.indexOf("}", idx);
  return idx >= 0 ? cssSource.slice(idx, end + 1) : "";
})();

assert.ok(pickerGridBlock.includes("minmax(58px"), "image picker thumbnails should be reduced only inside profileLiteImagePickerGrid");
assert.ok(
  cssSource.includes(".profileLiteImagePicker .clientPhotoPickerHeader") && cssSource.includes("position: sticky") && cssSource.includes("env(safe-area-inset-top)"),
  "image picker header should be sticky and safe-area aware for mobile Safari"
);
assert.ok(
  cssSource.includes(".profileLiteImagePickerSelect > span:first-child") && cssSource.includes("min-height: 38px"),
  "image picker preview square should be about 3x smaller than the old 116px preview"
);

// ─── Base module: inner surface JSX uses CSS variable for image covers ─────────

const baseSource = readFileSync(join(__dir, "../src/pages/profile-lite/ProfileLitePowerPlaceModuleBase.jsx"), "utf8");

// ─── Dynamic UI: old cover arrow overlay is removed ──────────────────────────

assert.ok(
  !moduleSource.includes("coverOffsetCornerGroup"),
  "old coverOffsetCornerGroup arrow overlay must be removed from the module"
);

assert.ok(
  !moduleSource.includes("shiftCoverOffset"),
  "shiftCoverOffset helper must be removed along with the arrow overlay"
);

assert.ok(
  baseSource.includes("innerCoverImageStyle"),
  "Base module must define innerCoverImageStyle helper for CSS variable approach"
);

assert.ok(
  baseSource.includes("function isDaoFuluContourAsset(src)") &&
  baseSource.includes("/symbols/power-place/dao/fulu/"),
  "Base module must define isDaoFuluContourAsset(src) for separating fulu contour assets from user covers"
);

assert.ok(
  baseSource.includes('const legacyDaoLayoutStyle = compositionDraft.__dao_style === DAO_LAYOUT_TEMPLATE_STYLE_ID') &&
  baseSource.includes('const daoStyle = legacyDaoLayoutStyle ? "style-1" : compositionDraft.__dao_style || "style-1"') &&
  baseSource.includes("const isDaoStyle1 = daoStyle === \"style-1\"") &&
  baseSource.includes("const isDaoTalisman1 = daoStyle === \"talisman-1\"") &&
  baseSource.includes("const isDaoTalisman2 = daoStyle === \"talisman-2\"") &&
  baseSource.includes("const isDaoFulu = DAO_FULU_STYLES.has(daoStyle)") &&
  baseSource.includes("const innerCoverSrc = coverDisplaySrc(innerCover)") &&
  baseSource.includes("const innerCoverIsFuluContour = isDaoFuluContourAsset(innerCoverSrc)"),
  "DAO style state must be computed once before render branches"
);

assert.ok(
  baseSource.includes("const daoBaseCoverStyle") &&
  baseSource.includes("const daoFuluStyle") &&
  baseSource.includes("const daoOuterStyle"),
  "DAO renderer must split base cover, fulu, and outer style objects"
);

assert.ok(
  !/style=\{\{[\s\S]*innerCoverImageStyle\(innerCover, coverDisplaySrc\(innerCover\)\)[\s\S]*daoFuluContourStyle\(compositionDraft\.__dao_style \|\| "style-1"\)[\s\S]*\}\}/.test(baseSource),
  "DAO outer surface must not blindly merge generic inner cover and fulu contour styles"
);

assert.ok(
  /daoBaseCoverStyle[\s\S]*!isDaoFulu[\s\S]*!innerCoverIsFuluContour[\s\S]*innerCoverImageStyle\(innerCover, innerCoverSrc\)/.test(baseSource),
  "Non-fulu DAO styles must ignore built-in fulu SVG contours as generic inner covers"
);

assert.ok(
  /daoFuluStyle[\s\S]*daoFuluContourStyle\(daoStyle\)[\s\S]*"--dao-fulu-user-cover-image"/.test(baseSource),
  "Fulu styles must pass contour and user cover through separate CSS variables"
);

assert.ok(
  baseSource.includes("const daoStyleGeometry") &&
  baseSource.includes('aspectRatio: "9 / 16"') &&
  baseSource.includes('aspectRatio: "1 / 2.9"') &&
  /daoOuterStyle[\s\S]*daoStyleGeometry/.test(baseSource),
  "DAO outer style must override field-scale geometry for talisman and fulu variants"
);

for (const helperName of ["renderDaoStyle1", "renderDaoTalisman1", "renderDaoTalisman2", "renderDaoFulu", "renderDaoFuOutlineLayout"]) {
  assert.ok(baseSource.includes(`function ${helperName}()`), `DAO renderer must define ${helperName}()`);
}

assert.ok(
  /isDaoTalisman2 \? renderDaoTalisman2\(\)[\s\S]*isDaoTalisman1 \? renderDaoTalisman1\(\)[\s\S]*isDaoFulu \? renderDaoFulu\(\)[\s\S]*isDaoFuOutline \? renderDaoFuOutlineLayout\(\)[\s\S]*renderDaoStyle1\(\)/.test(baseSource),
  "DAO render selection must route every style to its own helper branch"
);

assert.ok(
  baseSource.includes('"--power-inner-cover-image"'),
  "Base module innerCoverImageStyle must set --power-inner-cover-image CSS variable"
);

assert.ok(
  baseSource.includes("DAO_FULU_STYLE_VALUES"),
  "Base module must define DAO_FULU_STYLE_VALUES for fulu contour assets"
);

const expectedDaoFuOutlineVariants = [
  ["dao-fu-wide-gate-roof", "ДАО: широкие врата"],
  ["dao-fu-narrow-banner-roof", "ДАО: узкий свиток"],
  ["dao-fu-grand-gate-p", "ДАО: большие врата P"],
  ["dao-fu-bottle-p", "ДАО: сосуд P"],
  ["dao-fu-node-column", "ДАО: колонна с узлами"],
  ["dao-fu-soft-shoulder-banner", "ДАО: мягкий свиток"]
];

for (const [styleValue, label] of expectedDaoFuOutlineVariants) {
  assert.ok(baseSource.includes(`value: "${styleValue}"`), `${styleValue} must be selectable in DAO_STYLE_VARIANTS`);
  assert.ok(baseSource.includes(`label: "${label}"`), `${styleValue} must keep the requested Russian label`);
  assert.ok(baseSource.includes(`"${styleValue}": {`), `${styleValue} must have a stable DAO_FU_OUTLINE_STYLE_VALUES record`);
  assert.ok(moduleSource.includes(`value === "${styleValue}"`), `${styleValue} must be accepted by ProfileLitePowerPlaceModule daoStyleValue()`);
}

assert.ok(baseSource.includes("const DAO_FU_OUTLINE_STYLES = new Set"), "DAO outline styles must be grouped for stable rendering checks");
assert.ok(baseSource.includes("function renderDaoFuReferenceOutline()"), "DAO outline styles must keep a dedicated contour-only helper");
assert.ok(baseSource.includes("function renderDaoFuOutlineLayout()"), "DAO outline styles must render through a working layout helper");
assert.ok(baseSource.includes("isDaoFuOutline ? renderDaoFuOutlineLayout()"), "DAO render selection must route outline styles to the working layout helper");
assert.ok(baseSource.includes("!isDaoFulu && !isDaoFuOutline && !innerCoverIsFuluContour"), "DAO outline styles must keep user/background covers out of the empty contour interiors");
assert.ok(baseSource.includes("className: \"daoFuReferenceOutline\""), "DAO outline SVG must use a stable class for visual QA");
assert.ok(baseSource.includes("className=\"daoFuTopSignP\"") && baseSource.includes("y=\"116\""), "P variants must position the Latin P as a top sign in the roof/body gap");

const daoFuOutlineHelperSource = (() => {
  const start = baseSource.indexOf("function renderDaoFuReferenceOutline()");
  const end = baseSource.indexOf("const daoClassName", start);
  return start >= 0 && end > start ? baseSource.slice(start, end) : "";
})();

assert.ok(daoFuOutlineHelperSource, "new DAO outline SVG helper source must be extractable");
assert.doesNotMatch(daoFuOutlineHelperSource, /[\u3400-\u9fff]/u, "new DAO outline SVG helper must not add Chinese/Japanese text or internal calligraphy");
assert.doesNotMatch(daoFuOutlineHelperSource, /trigram|seal|sigil/i, "new DAO outline SVG helper must not add internal trigrams, seals, or sigils");

const daoFuOutlineLayoutSource = (() => {
  const start = baseSource.indexOf("function renderDaoFuOutlineLayout()");
  const end = baseSource.indexOf("function renderDaoStyle2()", start);
  return start >= 0 && end > start ? baseSource.slice(start, end) : "";
})();

assert.ok(daoFuOutlineLayoutSource, "DAO outline working layout helper source must be extractable");
assert.ok(daoFuOutlineLayoutSource.includes("daoFuOutlineScroll"), "DAO outline layout must wrap the contour in daoFuOutlineScroll");
assert.ok(daoFuOutlineLayoutSource.includes("daoFuOutlineCenterArea"), "DAO outline layout must render a center/client photo area");
assert.ok(daoFuOutlineLayoutSource.includes('renderCenterPhotoWithMode("daoCenterPhoto")'), "DAO outline layout must render the shared center photo picker");
assert.ok(daoFuOutlineLayoutSource.includes("daoFuOutlineNodeColumn"), "DAO outline layout must render a vertical mini-window column");
assert.ok(daoFuOutlineLayoutSource.includes("`${daoStyle}-${index + 1}`"), "DAO outline layout must use style-specific stable slot ids");
assert.ok(daoFuOutlineLayoutSource.includes("openObjectPicker(slotId)"), "DAO outline slots must open the object picker");
assert.ok(daoFuOutlineLayoutSource.includes("slotImageStyle(slotId, displaySrc)"), "DAO outline slots must preserve saved pan/zoom display style");
assert.ok(daoFuOutlineLayoutSource.includes("getSlotImagePanZoomHandlers(slotId)"), "DAO outline slots must support pan/zoom when an image is present");
assert.ok(daoFuOutlineLayoutSource.includes("getPowerPlaceSlotDropHandlers(slotId)"), "DAO outline slots must support drag/drop");

for (const selector of [
  ".daoMandalaSheet.dao-fu-outline",
  ".daoFuOutlineScroll",
  ".daoFuOutlineCenterArea .daoCenterPhoto",
  ".daoFuOutlineNodeColumn",
  ".daoFuOutlineSlot",
  ".daoFuReferenceOutline",
  ".daoFuReferenceOutline .daoFuTopSignP",
  ".daoMandalaSheet.dao-fu-bottle-p .daoFuTopSignP"
]) {
  assert.ok(cssSource.includes(selector), `${selector} must be styled for the new DAO outline variants`);
}

assert.ok(
  baseSource.includes('const DAO_LAYOUT_TEMPLATE_STYLE_ID = "dao-layout-template"') &&
  baseSource.includes('{ value: "dao-layout", label: "ДАО-Макет" }') &&
  baseSource.includes('const DAO_LAYOUT_OPTIONS_REF_KEY = "__dao_layout_options"') &&
  baseSource.includes('const DAO_LAYOUT_TEMPLATE_OPTIONS_REF_KEY = "__dao_layout_template_options"'),
  "DAO layout format must keep the legacy style id and register new plus legacy object_refs option keys"
);

assert.ok(
  baseSource.includes("function normalizeDaoLayoutTemplateOptions(value)") &&
  baseSource.includes('source.topCrown === "three_checks"') &&
  baseSource.includes("sideNodesVisible") &&
  baseSource.includes("sideNodeCount"),
  "DAO layout template options must be normalized for top ornament and side node controls"
);

assert.ok(
  baseSource.includes("function renderDaoLayoutOverlay(") &&
  baseSource.includes("daoLayoutTemplateTopMarker") &&
  baseSource.includes("daoLayoutTemplateRoofLine") &&
  baseSource.includes("daoLayoutTemplateCheck") &&
  baseSource.includes("daoLayoutTemplateSideNode"),
  "DAO layout overlay renderer must provide P marker plus roof/check variants without Chinese/Japanese characters"
);
const daoLayoutOverlaySource = baseSource.slice(baseSource.indexOf("function renderDaoLayoutOverlay("), baseSource.indexOf("function renderDaoTalismanOverlay("));
assert.doesNotMatch(daoLayoutOverlaySource, /[三清印]/u, "DAO layout overlay renderer must not include Chinese/Japanese marker text");

assert.ok(
  baseSource.includes("const DAO_LAYOUT_MINI_SLOT_NUMBERS = [3, 4, 5, 7]") &&
  baseSource.includes("const DAO_LAYOUT_INNER_SLOTS = DAO_LAYOUT_MINI_SLOT_NUMBERS.map") &&
  baseSource.includes("function renderDaoLayoutInnerStack()") &&
  baseSource.includes('data-slot-order={DAO_LAYOUT_MINI_SLOT_NUMBERS.join(",")}'),
  "DAO layout must use explicit 3,4,5,7 mini slots rendered as one ordered inner stack"
);

assert.ok(
  baseSource.includes("const DAO_SHARED_STAGE_STYLE_VALUES = new Set") &&
  baseSource.includes("function renderDaoSharedStage(") &&
  baseSource.includes("function renderDaoFieldBackgroundLayer(") &&
  baseSource.includes("function renderDaoInnerContentStack(") &&
  baseSource.includes("function renderDaoTalismanOverlay("),
  "DAO layout, new DAO styles, and shared DAO variants must use one shared stage/layer renderer"
);

assert.ok(
  /isDaoSharedStageStyle \? renderDaoSharedStage\(\)[\s\S]*isDaoLayoutTemplate \? renderDaoSharedStage\(\)/.test(baseSource) ||
  /isDaoLayoutTemplate \|\| isDaoSharedStageStyle[\s\S]*renderDaoSharedStage\(\)/.test(baseSource),
  "DAO render selection must route DAO-Макет and new DAO styles through the shared stage before legacy branches"
);

for (const styleValue of [
  "dao-fu-wide-gate-roof",
  "dao-fu-narrow-banner-roof",
  "dao-fu-grand-gate-p",
  "dao-fu-bottle-p",
  "dao-fu-node-column",
  "dao-fu-soft-shoulder-banner"
]) {
  assert.ok(
    baseSource.includes(`"${styleValue}"`) &&
    baseSource.includes("DAO_SHARED_STAGE_STYLE_VALUES") &&
    baseSource.includes(`layoutZone: "${styleValue}"`),
    `${styleValue} must be registered as a shared DAO stage style with a style-aware safe zone`
  );
}

assert.ok(
  baseSource.includes("DAO_SHARED_STAGE_MINI_SLOTS = DAO_LAYOUT_INNER_SLOTS") &&
  baseSource.includes('data-slot-order={DAO_LAYOUT_MINI_SLOT_NUMBERS.join(",")}'),
  "new DAO shared-stage styles and DAO-Макет must use the same 3,4,5,7 mini slot order"
);

assert.ok(
  baseSource.includes('topMarker: "P"') &&
  baseSource.includes('daoStyle === "dao-fu-grand-gate-p"') &&
  baseSource.includes('daoStyle === "dao-fu-bottle-p"'),
  "P-based DAO styles must render Latin P as a top marker in the shared overlay"
);

assert.doesNotMatch(
  baseSource.slice(baseSource.indexOf("function renderDaoTalismanOverlay("), baseSource.indexOf("const daoClassName")),
  /renderCenterPhotoWithMode/,
  "DAO top marker overlay must not render the client photo; client photo belongs inside the talisman body"
);

assert.ok(
  cssSource.includes(".daoLayoutTemplateInnerStack") &&
  cssSource.includes(".daoLayoutTemplateCenterArea .daoCenterPhoto") &&
  cssSource.includes(".daoLayoutTemplateMiniStack") &&
  cssSource.includes(".daoLayoutTemplateMiniSlot") &&
  cssSource.includes(".daoLayoutTemplateTopMarker"),
  "DAO layout CSS must style P marker, centered client photo, and continuous mini-mandala stack"
);

assert.match(
  cssSource,
  /\.daoLayoutTemplateBody \{[\s\S]*top: 23%;/,
  "DAO layout body must be shifted downward to leave room for the P marker above"
);

for (const [styleValue, assetPath] of [
  ["fu-paper-slip", "/symbols/power-place/dao/fulu/fu-paper-slip.svg"],
  ["cloud-register", "/symbols/power-place/dao/fulu/cloud-register.svg"],
  ["thunder-tablet", "/symbols/power-place/dao/fulu/thunder-tablet.svg"],
  ["taofu-charm", "/symbols/power-place/dao/fulu/taofu-charm.svg"]
]) {
  assert.ok(baseSource.includes(`"${styleValue}"`), `DAO_FULU_STYLE_VALUES must include ${styleValue}`);
  assert.ok(baseSource.includes(`contourAsset: "${assetPath}"`), `DAO_FULU_STYLE_VALUES must map ${styleValue} to ${assetPath}`);
  assert.equal(existsSync(join(__dir, `../public${assetPath}`)), true, `${assetPath} must exist in public assets`);
  const assetSource = readFileSync(join(__dir, `../public${assetPath}`), "utf8");
  assert.match(assetSource, /<title[^>]*>DAO /, `${assetPath} must keep a descriptive DAO title`);
  assert.match(assetSource, /contour|silhouette|outline|frame/i, `${assetPath} must describe its distinct contour-only talisman direction`);
  assert.doesNotMatch(assetSource, /pseudo-calligraphic|registry marks|angular marks|decorative abstract linework/i, `${assetPath} must not describe internal pseudo-calligraphy`);
  assert.doesNotMatch(assetSource, /<text\b|[\u3400-\u9fff]/u, `${assetPath} must not include readable sacred script or copied Chinese text`);
  assert.doesNotMatch(assetSource, /<circle\b|<defs\b|fill="url\(|filter=/, `${assetPath} must avoid glossy icon effects and generated filter/gradient internals`);
  assert.match(assetSource, /<path\b[^>]*fill="#/, `${assetPath} must include a paper-like filled slip surface`);
  assert.ok((assetSource.match(/<path\b/g) || []).length <= 4, `${assetPath} must stay contour-only without dense internal mark paths`);
  assert.ok((assetSource.match(/stroke-width=/g) || []).length <= 3, `${assetPath} must not keep internal pseudo-calligraphy strokes`);
}

const fuluAssetSources = [
  "/symbols/power-place/dao/fulu/fu-paper-slip.svg",
  "/symbols/power-place/dao/fulu/cloud-register.svg",
  "/symbols/power-place/dao/fulu/thunder-tablet.svg",
  "/symbols/power-place/dao/fulu/taofu-charm.svg"
].map((assetPath) => readFileSync(join(__dir, `../public${assetPath}`), "utf8"));

assert.equal(new Set(fuluAssetSources).size, 4, "All four DAO fulu SVG files must remain visually/source distinct");

assert.ok(
  !baseSource.includes("style={imageStyle(coverDisplaySrc(innerCover))}"),
  "Base module must not use imageStyle() directly for inner surface elements (use innerCoverImageStyle instead)"
);

// ─── DAO fulu: outer shape must not override custom cover images ─────────────

for (const selector of [
  ".daoMandalaSheet.dao-fu-paper-slip",
  ".daoMandalaSheet.dao-cloud-register",
  ".daoMandalaSheet.dao-thunder-tablet",
  ".daoMandalaSheet.dao-taofu-charm"
]) {
  assert.ok(cssSource.includes(selector), `${selector} must remain defined`);
  const idx = cssSource.indexOf(`${selector} {`);
  const end = cssSource.indexOf("}", idx);
  const block = idx >= 0 ? cssSource.slice(idx, end + 1) : "";
  assert.ok(block.length > 0, `${selector} standalone rule must exist`);
  assert.doesNotMatch(
    block,
    /background\s*:[^;]+!important/i,
    `${selector} must not set background: ... !important on the outer element that receives innerCoverImageStyle`
  );
}

assert.ok(cssSource.includes(".daoFuluScroll"), ".daoFuluScroll must remain as the fulu content wrapper");
assert.ok(cssSource.includes(".daoFuluContourLayer"), ".daoFuluContourLayer must remain as the single visual contour system");
assert.ok(cssSource.includes(".dao-fulu"), "CSS must define shared .dao-fulu modifier for fulu technical holder");
assert.ok(cssSource.includes("--dao-fulu-user-cover-image"), "CSS must consume --dao-fulu-user-cover-image for subtle user cover layer");

for (const selector of [
  ".daoFuluFallbackPaper",
  ".daoFuluTopHead",
  ".daoFuluSideRail",
  ".daoFuluBottomBase",
  ".daoFuluHeader",
  ".daoFuluFooter",
  ".daoFuluSealBox",
  ".daoFuluPureMarks"
]) {
  assert.equal(cssSource.includes(selector), false, `${selector} must not remain in CSS for fulu styles`);
  assert.equal(baseSource.includes(selector.slice(1)), false, `${selector} must not be rendered for fulu styles`);
}

assert.equal(
  (baseSource.match(/className="daoFuluContourLayer"/g) || []).length,
  1,
  "Fulu styles must render exactly one contour layer"
);

const style1Branch = baseSource.slice(baseSource.indexOf("function renderDaoStyle1()"), baseSource.indexOf("function renderDaoTalisman1()"));
const talisman1Branch = baseSource.slice(baseSource.indexOf("function renderDaoTalisman1()"), baseSource.indexOf("function renderDaoTalisman2()"));
const talisman2Branch = baseSource.slice(baseSource.indexOf("function renderDaoTalisman2()"), baseSource.indexOf("function renderDaoFulu()"));
const fuluBranch = baseSource.slice(baseSource.indexOf("function renderDaoFulu()"), baseSource.indexOf("function renderDaoStyle2()"));
const outlineBranch = baseSource.slice(baseSource.indexOf("function renderDaoFuOutlineLayout()"), baseSource.indexOf("function renderDaoStyle2()"));
const style2Branch = baseSource.slice(baseSource.indexOf("function renderDaoStyle2()"), baseSource.indexOf("const daoClassName"));

assert.ok(style1Branch.includes("daoUsinCore"), "style-1 branch must render classic daoUsinCore");
assert.doesNotMatch(style1Branch, /daoFuluContourLayer|daoTalismanScroll|daoTalisman2Scroll/, "style-1 branch must not render talisman or fulu layers");
assert.ok(talisman1Branch.includes("daoTalismanScroll") && talisman1Branch.includes("daoTalismanBody"), "talisman-1 branch must render its circular talisman frame");
assert.doesNotMatch(talisman1Branch, /daoFuluContourLayer|daoTalisman2Scroll|daoUsinCore/, "talisman-1 branch must not render fulu, talisman-2, or style-1 layers");
assert.ok(talisman2Branch.includes("daoTalisman2Scroll") && talisman2Branch.includes("dao-talisman-2-${index + 1}"), "talisman-2 branch must render vertical generated nodes");
assert.doesNotMatch(talisman2Branch, /daoFuluContourLayer|daoTalismanBody|daoUsinCore/, "talisman-2 branch must not render fulu, talisman-1 body, or style-1 layers");
assert.ok(fuluBranch.includes("daoFuluContourLayer"), "fulu branch must render the single contour layer");
assert.doesNotMatch(fuluBranch, /daoTalismanScroll|daoTalismanBody|daoUsinCore/, "fulu branch must not render talisman or style-1 layers");
assert.ok(outlineBranch.includes("renderDaoFuReferenceOutline()") && outlineBranch.includes("daoFuOutlineNodeColumn"), "DAO outline branch must combine contour and working mini-window layout");
assert.doesNotMatch(outlineBranch, /daoFuluContourLayer|daoTalismanScroll|daoTalismanBody|daoTalisman2Scroll|daoUsinCore/, "DAO outline branch must not render fulu, talisman, talisman-2, or style-1 layers");
assert.ok(style2Branch.includes("daoStyle2Scroll") && style2Branch.includes("dao-style-2-${index + 1}"), "style-2 branch must render its own vertical mini-window row");
assert.doesNotMatch(style2Branch, /daoFuluContourLayer|daoTalismanScroll|daoTalismanBody|daoTalisman2Scroll|daoUsinCore/, "style-2 branch must not render fulu, talisman, talisman-2, or style-1 layers");

assert.ok(
  cssSource.includes("background-image: var(--dao-fulu-contour-image)") &&
  cssSource.includes("background-size: contain") &&
  cssSource.includes("background-repeat: no-repeat") &&
  cssSource.includes("background-position: center"),
  ".daoFuluContourLayer must render the style-specific SVG contour through --dao-fulu-contour-image"
);

assert.ok(
  cssSource.includes(".daoMandalaSheet .daoElementImage") &&
  cssSource.includes(".daoTalisman2Node .daoElementImage") &&
  cssSource.includes(".daoFuluSlot .daoElementImage"),
  "DAO node flattening must stay scoped to DAO sheet, talisman-2, and fulu selectors"
);

assert.ok(
  fuluBranch.includes("compositionDraft.__dao_talisman_node_count") &&
  fuluBranch.includes("daoFuluNodeColumn") &&
  fuluBranch.includes("dao-fulu-${index + 1}"),
  "fulu branch must reuse the shared DAO talisman node count while keeping distinct fulu slot IDs"
);

assert.ok(
  cssSource.includes(".daoFuluNodeColumn") &&
  cssSource.includes(".daoFuluSlot") &&
  cssSource.includes("flex-direction: column"),
  "fulu mini windows must render as a vertical column"
);

assert.ok(
  cssSource.includes("width: min(calc(var(--power-field-scale, 96%) * 2.28), 58vw)"),
  "mobile fulu width must keep responding to Размер поля through --power-field-scale"
);

assert.ok(
  baseSource.includes("renderDaoStyle2") &&
  baseSource.includes("isDaoStyle2 ? renderDaoStyle2()") &&
  baseSource.includes('isDaoStyle2 ? " dao-style-2"'),
  "Base module must add and route an isolated DAO style-2 render branch"
);

assert.ok(
  baseSource.includes("--dao-field-cover-image") &&
  baseSource.includes("--dao-field-cover-opacity") &&
  baseSource.includes("daoFieldCoverLayer") &&
  cssSource.includes(".daoFieldCoverLayer") &&
  cssSource.includes(".daoStyle2UserCoverLayer") &&
  cssSource.includes("width: var(--power-field-scale, 78%)") &&
  cssSource.includes("background-image: var(--dao-field-cover-image, none)") &&
  cssSource.includes("opacity: var(--dao-field-cover-opacity, 0)"),
  "DAO Размер поля must scale a real borderless inner/user cover layer while staying invisible without an image"
);

const daoSharedStageSource = baseSource.slice(baseSource.indexOf("function renderDaoSharedStage("), baseSource.indexOf("const daoClassName"));
assert.ok(
  daoSharedStageSource.includes('renderDaoFieldBackgroundLayer("daoSharedFieldLayer")') &&
  daoSharedStageSource.indexOf("renderDaoFieldBackgroundLayer") < daoSharedStageSource.indexOf("renderDaoTalismanOverlay"),
  "new DAO outline layouts must render the shared field/background image layer behind the red contour overlay"
);

assert.ok(
  cssSource.includes(".daoSharedFieldLayer") &&
  cssSource.includes("width: var(--power-field-scale, 78%)") &&
  cssSource.includes("background-image: var(--dao-field-cover-image, none)") &&
  !/\.daoMandalaSheet\.dao-fu-outline\s*\{[\s\S]*?--dao-field-cover-image:\s*none;/.test(cssSource),
  "new DAO outline styles must keep the selected field image and Размер поля scale wired through shared CSS variables"
);

assert.ok(
  cssSource.includes(".daoStyle2CenterArea .daoCenterPhoto") &&
  cssSource.includes("aspect-ratio: 1 / 1") &&
  cssSource.includes("border-radius: 50%") &&
  cssSource.includes("background-size: cover") &&
  cssSource.includes("width: clamp(74px, 100%, 108px)") &&
  cssSource.includes(".daoFuluCenterArea .daoCenterPhoto") &&
  cssSource.includes(".daoTalisman2CenterArea .daoCenterPhoto") &&
  cssSource.includes(".daoFuOutlineCenterArea .daoCenterPhoto"),
  "vertical DAO styles must keep central photo prominent near the upper axis"
);

assert.ok(
  moduleSource.includes(".profileLitePowerPlace .daoStyle2CenterArea .daoCenterPhoto") &&
  moduleSource.includes(".profileLitePowerPlace .daoTalisman2CenterArea .daoCenterPhoto") &&
  moduleSource.includes(".profileLitePowerPlace .daoFuluCenterArea .daoCenterPhoto") &&
  moduleSource.includes(".profileLitePowerPlace .daoFuOutlineCenterArea .daoCenterPhoto") &&
  moduleSource.includes("width: clamp(74px, 100%, 108px) !important") &&
  moduleSource.includes("height: clamp(74px, 100%, 108px) !important"),
  "dynamic center-frame CSS must not squeeze vertical DAO center photos with the generic daoCenterPhoto width"
);

// ─── Chess cover-none is fully transparent (outer background shows through) ────

assert.ok(
  chessNoneBlock.includes("transparent"),
  "chess cover-none must be transparent so the outer panel background shows through"
);

assert.ok(
  !chessNoneBlock.includes("rgba(244, 241, 235"),
  "chess cover-none must not use the old warm neutral fill — must be transparent"
);

// chess cells should also be transparent in cover-none
assert.ok(
  cssSource.includes(".power-place-chess.cover-none .power-place-chess__board"),
  "chess cover-none must set the board itself to transparent"
);

// ─── Dynamic style: zodiacClockFace / daoUsinCore follow centerShape ──────────

assert.ok(
  moduleSource.includes(".zodiacClockFace") && moduleSource.includes("border-radius: ${centerRadius}"),
  "dynamic style must apply centerRadius to zodiacClockFace so square mode removes the clock-face circle"
);

assert.ok(
  moduleSource.includes(".daoUsinCore") && moduleSource.includes("border-radius: ${centerRadius}"),
  "dynamic style must apply centerRadius to daoUsinCore so square mode removes the DAO core circle"
);

// ─── Motion mode: zodiac geometry uses semantic radius constants ─────────────

assert.ok(
  baseSource.includes("ZODIAC_OUTER_SLOT_RADIUS"),
  "ZODIAC_OUTER_SLOT_RADIUS must be a named constant to document outer slot ring position"
);

assert.ok(
  baseSource.includes("ZODIAC_CENTER_EDGE_RADIUS"),
  "ZODIAC_CENTER_EDGE_RADIUS must be a named constant to document center photo edge position"
);

const zodiacMotionRadiusMatch = baseSource.match(/const ZODIAC_MOTION_RADIUS\s*=\s*[^;]+;\s*/);
assert.ok(zodiacMotionRadiusMatch, "ZODIAC_MOTION_RADIUS must be defined");

assert.ok(
  baseSource.includes("ZODIAC_OUTER_SLOT_RADIUS") && baseSource.includes("ZODIAC_CENTER_EDGE_RADIUS"),
  "ZODIAC_MOTION_RADIUS must be derived from ZODIAC_OUTER_SLOT_RADIUS and ZODIAC_CENTER_EDGE_RADIUS"
);

// ─── Safe inner ring: ZODIAC_VIDEO_COPY_SAFE_RADIUS between center and outer ──

assert.ok(
  baseSource.includes("ZODIAC_VIDEO_COPY_SAFE_RADIUS"),
  "ZODIAC_VIDEO_COPY_SAFE_RADIUS must be a named constant for the safe inner ring"
);

{
  const safeRadiusMatch = baseSource.match(/const ZODIAC_VIDEO_COPY_SAFE_RADIUS\s*=\s*(\d+)/);
  assert.ok(safeRadiusMatch, "ZODIAC_VIDEO_COPY_SAFE_RADIUS must have a numeric literal value");

  const outerSlotRadiusMatch = baseSource.match(/const ZODIAC_OUTER_SLOT_RADIUS\s*=\s*(\d+)/);
  const centerEdgeRadiusMatch = baseSource.match(/const ZODIAC_CENTER_EDGE_RADIUS\s*=\s*(\d+)/);
  assert.ok(outerSlotRadiusMatch && centerEdgeRadiusMatch, "ZODIAC_OUTER_SLOT_RADIUS and ZODIAC_CENTER_EDGE_RADIUS must have numeric values");

  const safeRadius = Number(safeRadiusMatch[1]);
  const outerSlotRadius = Number(outerSlotRadiusMatch[1]);
  const centerEdgeRadius = Number(centerEdgeRadiusMatch[1]);

  assert.ok(
    safeRadius < outerSlotRadius,
    `ZODIAC_VIDEO_COPY_SAFE_RADIUS (${safeRadius}) must be less than ZODIAC_OUTER_SLOT_RADIUS (${outerSlotRadius}) so copies stay inside the outer ring`
  );

  assert.ok(
    safeRadius > centerEdgeRadius,
    `ZODIAC_VIDEO_COPY_SAFE_RADIUS (${safeRadius}) must be greater than ZODIAC_CENTER_EDGE_RADIUS (${centerEdgeRadius}) so copies clear the center photo`
  );
}

// ─── Motion photo count-4: copies must be full-sized circles ─────────────────

const motionCount4Block = (() => {
  const idx = cssSource.indexOf(".profileLitePowerPlace .powerPlaceMotionPhoto--count-4 {");
  const end = cssSource.indexOf("}", idx);
  return idx >= 0 ? cssSource.slice(idx, end + 1) : "";
})();

assert.ok(motionCount4Block.length > 0, "powerPlaceMotionPhoto--count-4 rule must exist");

const count4PercentMatch = motionCount4Block.match(/clamp\([^,]+,\s*([\d.]+)%/);
assert.ok(count4PercentMatch, "count-4 motion photo width must use a % clamp value");
assert.ok(
  Number(count4PercentMatch[1]) >= 11,
  `count-4 motion photo must be at least 11% wide to be visible as a full circle (got ${count4PercentMatch[1]}%)`
);

// ─── Gradient tones: CSS coverage ────────────────────────────────────────────

for (const tone of ["gradient-gold", "gradient-forest", "gradient-night", "gradient-fire", "gradient-water"]) {
  assert.ok(
    cssSource.includes(`cover-${tone}`),
    `CSS must define cover-${tone} rule for mandala inner surface gradient preset`
  );
  assert.ok(
    cssSource.includes(`.coverPreview.tone-${tone}`),
    `CSS must define .coverPreview.tone-${tone} rule for the cover preview chip`
  );
}

assert.ok(
  cssSource.includes("powerPlacePdfOnlyArea") && cssSource.includes("cover-gradient-gold"),
  "print area must include gradient-gold coverage for PDF export"
);

// ─── Gradient tones: inner surface rules use !important ───────────────────────

for (const tone of ["gradient-gold", "gradient-forest", "gradient-night", "gradient-fire", "gradient-water"]) {
  const ruleIdx = cssSource.indexOf(`.zodiacMandalaSheet.cover-${tone}`);
  assert.ok(ruleIdx >= 0, `CSS must define .zodiacMandalaSheet.cover-${tone} for inner surface`);
  const ruleBlock = cssSource.slice(ruleIdx, cssSource.indexOf("}", ruleIdx) + 1);
  assert.ok(
    ruleBlock.includes("!important"),
    `.zodiacMandalaSheet.cover-${tone} background must use !important to override dynamic rules`
  );
}

// ─── Gradient swatch buttons: JSX and CSS coverage ────────────────────────────

assert.ok(
  baseSource.includes("coverVariantSwatch"),
  "Base module must render coverVariantSwatch class for gradient options"
);

assert.ok(
  baseSource.includes("isGradientCover"),
  "Base module must detect gradient covers with isGradientCover"
);

assert.ok(
  baseSource.includes("coverVariantSwatchPreview"),
  "Base module must render coverVariantSwatchPreview span"
);

assert.ok(
  baseSource.includes("coverVariantSwatchLabel"),
  "Base module must render coverVariantSwatchLabel span"
);

for (const tone of ["gradient-gold", "gradient-forest", "gradient-night", "gradient-fire", "gradient-water"]) {
  assert.ok(
    cssSource.includes(`.coverVariantSwatch--${tone}`),
    `CSS must define .coverVariantSwatch--${tone} swatch color rule`
  );
}

assert.ok(
  cssSource.includes(".coverVariantSwatchPreview"),
  "CSS must define .coverVariantSwatchPreview base style"
);

assert.ok(
  cssSource.includes(".coverVariantSwatch.active"),
  "CSS must define active state for .coverVariantSwatch"
);

// ─── Center photoScaleControl and slot photo editor both expose Масштаб фото ───

assert.ok(
  baseSource.includes('className: "photoScaleControl"') || baseSource.includes('className="photoScaleControl"'),
  "center photoScaleControl must be rendered in constructor controls"
);

assert.ok(
  baseSource.includes("Масштаб фото"),
  "constructor controls and renderSlotPhotoEditor must include Масштаб фото sliders"
);

// ─── DAO style selector: __dao_style stored in object_refs ───────────────────

assert.ok(
  moduleSource.includes('DAO_STYLE_REF_KEY = "__dao_style"'),
  "DAO_STYLE_REF_KEY must be defined as __dao_style in the wrapper module"
);

assert.ok(
  moduleSource.includes("__dao_style: daoStyle"),
  "daoStyle must be passed through enhancedDraft as __dao_style"
);

assert.ok(
  moduleSource.includes("function daoStyleValue("),
  "daoStyleValue normalizer must be defined in the wrapper module"
);

assert.ok(
  moduleSource.includes('function daoStyleValue(') && moduleSource.includes('"style-2"') && moduleSource.includes('"talisman-2"') && moduleSource.includes('"talisman"') && moduleSource.includes('"talisman-1"') && moduleSource.includes('"style-1"'),
  "daoStyleValue must handle style-1, style-2, legacy talisman→talisman-1 mapping, talisman-1, and talisman-2 values"
);

for (const fuluVal of ["fu-paper-slip", "cloud-register", "thunder-tablet", "taofu-charm"]) {
  assert.ok(
    moduleSource.includes(`"${fuluVal}"`),
    `daoStyleValue must preserve and return "${fuluVal}" unchanged`
  );
}

assert.ok(
  moduleSource.includes('"talisman" || value === "talisman-1"') || (moduleSource.includes('"talisman"') && moduleSource.includes('"talisman-1"') && /talisman.*talisman-1|talisman-1.*talisman/.test(moduleSource)),
  "daoStyleValue must map legacy 'talisman' to 'talisman-1'"
);

// ─── DAO talisman: CSS and JSX contracts ─────────────────────────────────────

// Outer surface stays .daoMandalaSheet — field_scale, print/PDF and cover contracts inherited
assert.ok(
  cssSource.includes(".daoMandalaSheet.dao-talisman"),
  ".daoMandalaSheet.dao-talisman must override visual shape while keeping outer surface class"
);

assert.ok(
  cssSource.includes(".daoTalismanScroll"),
  ".daoTalismanScroll must be defined in CSS (nested inside .daoMandalaSheet)"
);

assert.ok(
  cssSource.includes(".daoTalismanRoof"),
  ".daoTalismanRoof must be defined in CSS for the talisman head/roof"
);

assert.ok(
  cssSource.includes(".daoTalismanSeal"),
  ".daoTalismanSeal must be defined in CSS for the bottom seal"
);

assert.ok(
  cssSource.includes(".daoTalismanSlot"),
  ".daoTalismanSlot must be defined in CSS for talisman element slots"
);

// JSX: talisman is rendered inside daoMandalaSheet (not as a standalone root)
assert.ok(
  baseSource.includes("dao-talisman"),
  "Base module must add dao-talisman class modifier to daoMandalaSheet"
);

assert.ok(
  baseSource.includes("daoTalismanScroll"),
  "Base module must render daoTalismanScroll nested inside daoMandalaSheet"
);

assert.ok(
  baseSource.includes("DAO_STYLE_VARIANTS"),
  "Base module must define DAO_STYLE_VARIANTS"
);

assert.ok(
  baseSource.includes('"style-1"') && baseSource.includes('"style-2"') && baseSource.includes('"talisman-1"') && baseSource.includes('"talisman-2"'),
  "DAO_STYLE_VARIANTS must include style-1, style-2, talisman-1, and talisman-2 values"
);

assert.ok(
  baseSource.includes("daoStyleSelector"),
  "Base module must render daoStyleSelector for DAO constructor type"
);

assert.ok(
  baseSource.includes("mandalaStyleSelector daoStyleSelector"),
  "DAO style selector must also carry mandalaStyleSelector class for shared pill button styling"
);

assert.ok(
  baseSource.includes("__dao_style") && baseSource.includes('"__dao_style"'),
  "Base module must use __dao_style to read/write the DAO style"
);

assert.ok(
  cssSource.includes(".daoTalismanPureMarks"),
  ".daoTalismanPureMarks must be defined in CSS for the three pure marks header"
);

assert.ok(
  cssSource.includes(".daoTalismanBody"),
  ".daoTalismanBody must be defined in CSS for the absolute-positioned slot area"
);

assert.ok(
  cssSource.includes(".daoTalismanCenterArea"),
  ".daoTalismanCenterArea must be defined in CSS for the talisman center photo positioning"
);

assert.ok(
  cssSource.includes(".daoTalismanSlot--water") && cssSource.includes(".daoTalismanSlot--fire"),
  "CSS must define absolute positions for individual talisman slot variants"
);

assert.ok(
  cssSource.includes(".powerPlacePdfOnlyArea .daoMandalaSheet.dao-talisman"),
  "print area must include talisman-specific print/PDF rules"
);

// Talisman 1 slot IDs: dao-${element.id} pattern (dao-water, dao-wood, etc.)
for (const elementId of ["water", "wood", "fire", "earth", "metal"]) {
  const slotIdPattern = new RegExp(`dao-\\$\\{element\\.id\\}|dao-${elementId}`);
  assert.ok(
    slotIdPattern.test(baseSource),
    `talisman-1 mode must keep dao-${elementId} slot id pattern`
  );
}

// Talisman 2 must use dao-talisman-2-${index + 1} nodes, not DAO_ELEMENTS.slice
assert.ok(
  baseSource.includes("dao-talisman-2-${index + 1}") || baseSource.includes("`dao-talisman-2-${index + 1}`"),
  "Talisman 2 must generate slot IDs as dao-talisman-2-${index + 1}"
);

assert.ok(
  baseSource.includes("data-node-count={nodeCount}") && cssSource.includes('.daoTalisman2Scroll[data-node-count="9"]'),
  "Talisman 2 must expose node-count hooks for 3/5/7/9 vertical spacing"
);

assert.ok(
  !baseSource.match(/talisman-2[\s\S]{0,300}DAO_ELEMENTS\.slice/),
  "Talisman 2 must not use DAO_ELEMENTS.slice for node generation"
);

// ── DAO Fulu style variants contract ─────────────────────────────────────────

for (const value of ["fu-paper-slip", "cloud-register", "thunder-tablet", "taofu-charm"]) {
  assert.ok(
    baseSource.includes(`"${value}"`),
    `DAO_STYLE_VARIANTS must include ${value}`
  );
}

const daoIdeographSymbolIds = [
  "symbol-dao-ideograph-water",
  "symbol-dao-ideograph-wood",
  "symbol-dao-ideograph-fire",
  "symbol-dao-ideograph-earth",
  "symbol-dao-ideograph-metal",
  "symbol-dao-ideograph-health",
  "symbol-dao-ideograph-wealth",
  "symbol-dao-ideograph-love"
];
const daoIdeographAssets = [
  "water.svg",
  "wood.svg",
  "fire.svg",
  "earth.svg",
  "metal.svg",
  "health.svg",
  "wealth.svg",
  "love.svg"
];

for (const id of daoIdeographSymbolIds) {
  assert.ok(symbolLibrarySource.includes(`id: "${id}"`), `DAO symbol library must include ${id}`);
}

for (const asset of daoIdeographAssets) {
  assert.equal(
    existsSync(join(__dir, `../public/symbols/power-place/dao/dao-ideograph-${asset}`)),
    true,
    `DAO ideograph asset must exist: ${asset}`
  );
}

assert.ok(
  symbolLibrarySource.includes('shelf: "dao"') &&
  symbolLibrarySource.includes("/symbols/power-place/dao/dao-ideograph-") &&
  !symbolLibrarySource.includes('kind: "power-place-background",\n    src: "/symbols/power-place/dao/dao-ideograph-'),
  "DAO ideographs must be registered as DAO symbols, not DAO backgrounds"
);

assert.ok(
  baseSource.includes("DAO_FULU_STYLES"),
  "Base module must define DAO_FULU_STYLES set for new fulu style variants"
);

assert.ok(
  cssSource.includes(".daoFuluScroll"),
  "CSS must define .daoFuluScroll for fulu inner scroll layout"
);

assert.ok(
  cssSource.includes(".daoFuluContourLayer"),
  "CSS must define .daoFuluContourLayer as the single fulu visual frame"
);

assert.ok(
  cssSource.includes(".daoFuluNodeColumn") && !cssSource.includes(".daoFuluSlot--water") && !cssSource.includes(".daoFuluSlot--fire"),
  "CSS must use a counted vertical .daoFuluNodeColumn instead of fixed five-position fulu slots"
);

for (const cls of ["dao-fu-paper-slip", "dao-cloud-register", "dao-thunder-tablet", "dao-taofu-charm"]) {
  assert.ok(
    cssSource.includes(`.daoMandalaSheet.${cls}`),
    `CSS must define .daoMandalaSheet.${cls} modifier`
  );
}

assert.ok(
  baseSource.includes("daoFuluScroll") && !baseSource.match(/daoFuluScroll[\s\S]{0,2000}三清/),
  "daoFuluScroll rendering block must not include 三清 ritual text"
);

assert.ok(
  moduleSource.includes("aspect-ratio: 1 / 2.9") || moduleSource.includes("aspect-ratio: 1/2.9"),
  "profileLiteFitFixStyles must include aspect-ratio 1/2.9 override for fulu DAO styles"
);

assert.ok(
  moduleSource.includes(".daoMandalaSheet.dao-talisman") &&
  moduleSource.includes(".daoMandalaSheet.dao-talisman-2") &&
  moduleSource.includes("aspect-ratio: 9 / 16"),
  "profileLiteFitFixStyles must preserve tall 9/16 proportions for talisman-1 and talisman-2"
);

assert.ok(
  cssSource.includes(".profileLitePowerPlace .powerMandalaPanel .daoMandalaSheet.dao-talisman-2") &&
  cssSource.includes(".profileLitePowerPlace .daoMandalaSheet.dao-talisman-2 .daoTalisman2Node .daoElementImage"),
  "mobile DAO scale overrides must preserve talisman-2 proportions and node caps"
);

for (const scriptSource of [layoutFinalFixSource, mobileFieldBoostSource]) {
  assert.ok(
    scriptSource.includes("isolatedDaoGeometry") &&
    scriptSource.includes("dao-talisman-2") &&
    scriptSource.includes("dao-fu-paper-slip"),
    "public layout hotfix scripts must not overwrite isolated DAO talisman/fulu geometry with generic field scale"
  );
}

assert.ok(
  moduleSource.includes("dao-fu-paper-slip") && moduleSource.includes("dao-cloud-register") &&
  moduleSource.includes("dao-thunder-tablet") && moduleSource.includes("dao-taofu-charm"),
  "profileLiteFitFixStyles must include overrides for all 4 fulu DAO CSS classes"
);

assert.ok(
  cssSource.includes("field-layout-square .daoMandalaSheet.dao-fu-paper-slip") ||
  cssSource.includes("field-layout-square .daoMandalaSheet.dao-cloud-register"),
  "CSS must override field-layout-square for fulu DAO styles to prevent square aspect-ratio"
);

assert.ok(
  cssSource.includes("clamp(30px") && cssSource.includes("daoElementImage"),
  "CSS must cap .daoElementImage size for fulu DAO styles using clamp()"
);

console.log("powerPlaceStyleContract: all assertions passed");

// ── Visibility settings CSS contract ─────────────────────────────────────────
assert.ok(cssSource.includes(".inlineVisibilityScaleToggle"), "CSS must define inline scale visibility toggles");
assert.ok(cssSource.includes(".coverOuterVisibilityToggle"), "CSS must define outer cover visibility toggle near the cover selector");
assert.ok(cssSource.includes(".power-place-layer-hidden"), "CSS must define .power-place-layer-hidden modifier class");
assert.ok(cssSource.includes(".power-place-hide-slots"), "CSS must define .power-place-hide-slots rule");
assert.ok(cssSource.includes(".power-place-hide-outer-cover"), "CSS must define .power-place-hide-outer-cover rule");
assert.ok(cssSource.includes(".power-place-hide-inner-cover"), "CSS must define .power-place-hide-inner-cover rule");
assert.ok(cssSource.includes(".power-place-hide-center"), "CSS must define .power-place-hide-center rule");

// ── Zodiac 2 CSS contract ─────────────────────────────────────────────────────

assert.ok(
  cssSource.includes(".zodiacMandalaSheet.zodiac-2-format"),
  "CSS must define .zodiacMandalaSheet.zodiac-2-format rule block"
);

assert.ok(
  cssSource.includes(".zodiacInnerPosition"),
  "CSS must define .zodiacInnerPosition for inner ring slot wrappers"
);

assert.ok(
  cssSource.includes(".zodiacInnerPositionImage"),
  "CSS must define .zodiacInnerPositionImage for inner ring slot buttons"
);

assert.match(
  cssSource,
  /\.zodiacInnerPositionImage\s*\{[\s\S]*width:\s*min\(28px,\s*100%\)/,
  "Zodiac 2 inner slot base size must stay compact enough to avoid the center photo"
);

assert.ok(
  cssSource.includes(".zodiacInnerPosition.inner-1"),
  "CSS must define absolute position for .zodiacInnerPosition.inner-1"
);

assert.ok(
  cssSource.includes(".zodiacInnerPosition.inner-12"),
  "CSS must define absolute position for .zodiacInnerPosition.inner-12"
);

assert.ok(
  cssSource.includes("zodiac-2-format") && cssSource.includes("zodiacInnerPositionImage"),
  "CSS must include both zodiac-2-format and zodiacInnerPositionImage rules"
);

assert.match(
  cssSource,
  /\.zodiacMandalaSheet\.zodiac-2-format\s+\.zodiacInnerPositionImage\s*\{[\s\S]*transform:\s*scale\(calc\(var\(--power-source-slot-scale,\s*1\)\s*\*\s*1\.5\)\)/,
  "Zodiac 2 inner slot images must be scaled 1.5x through a scoped zodiac-2-format rule"
);

{
  const mobileStart = cssSource.indexOf("@media (max-width: 640px)", cssSource.indexOf(".zodiacMandalaSheet.zodiac-2-format"));
  const mobileBlock = mobileStart === -1 ? "" : cssSource.slice(mobileStart, cssSource.indexOf("/* ─── Zodiac style", mobileStart));
  assert.ok(
    mobileStart !== -1 && mobileBlock.includes("zodiacInnerPositionImage"),
    "CSS must include mobile sizing for .zodiacInnerPositionImage in a max-width:640px media query"
  );
  assert.ok(
    mobileStart !== -1 && /zodiacInnerPositionImage\s*\{[\s\S]*width:\s*min\(18px,\s*100%\)/.test(mobileBlock),
    "Mobile Zodiac 2 inner slot base size must avoid center overlap at 390px"
  );
}

assert.match(
  cssSource,
  /@media \(max-width:\s*640px\)\s*\{[\s\S]*\.zodiacMandalaSheet\.zodiac-2-format\s+\.zodiacInnerPositionImage\s*\{[\s\S]*width:\s*min\(18px,\s*100%\)/,
  "Later mobile CSS must preserve the scoped 18px Zodiac 2 inner slot size"
);

assert.ok(
  moduleSource.includes(".zodiacInnerPositionImage[style]"),
  "Wrapper module dynamic CSS must include .zodiacInnerPositionImage[style] selector for pan/zoom support"
);

console.log("Zodiac 2 CSS contract: all assertions passed.");

// ─── Star 2 CSS contract ────────────────────────────────────────────────────

assert.ok(
  cssSource.includes(".starMandalaSheet.star-2-format"),
  "CSS must define .starMandalaSheet.star-2-format for the expanded Star 2 layout"
);

assert.ok(
  cssSource.includes(".starAdditionalPosition"),
  "CSS must define .starAdditionalPosition for the five additional Star 2 slots"
);

assert.ok(
  cssSource.includes(".starAdditionalPositionImage"),
  "CSS must define .starAdditionalPositionImage for Star 2 additional slot buttons"
);

for (let index = 1; index <= 5; index += 1) {
  assert.ok(
    cssSource.includes(`.starAdditionalPosition.extra-${index}`),
    `CSS must position Star 2 additional slot ${index}`
  );
}

assert.match(
  cssSource,
  /\.starAdditionalPositionImage\s*\{[\s\S]*min-width:\s*30px[\s\S]*min-height:\s*30px/,
  "Star 2 additional slots must keep a tappable minimum size"
);

assert.match(
  cssSource,
  /@media \(max-width:\s*640px\)\s*\{[\s\S]*\.starMandalaSheet\.star-2-format\s+\.starAdditionalPositionImage\s*\{[\s\S]*width:\s*min\(34px,\s*100%\)/,
  "Mobile Star 2 additional slot buttons must be sized for 390px screens"
);

assert.ok(
  moduleSource.includes(".starAdditionalPositionImage[style]"),
  "Wrapper module dynamic CSS must include .starAdditionalPositionImage[style] for pan/zoom support"
);

console.log("Star 2 CSS contract: all assertions passed.");

// ─── Zodiac style CSS contract ────────────────────────────────────────────────

assert.ok(
  cssSource.includes(".zodiac-style-stars"),
  "CSS must define .zodiac-style-stars rule for 8-ray star shape"
);

assert.ok(
  cssSource.includes(".zodiacRibbonSheet"),
  "CSS must define .zodiacRibbonSheet for Лента style"
);

assert.ok(
  cssSource.includes(".zodiacRibbonTrack"),
  "CSS must define .zodiacRibbonTrack for the horizontal ribbon scroll container"
);

assert.ok(
  cssSource.includes(".zodiacRibbonCell"),
  "CSS must define .zodiacRibbonCell for individual ribbon divisions"
);

assert.ok(
  cssSource.includes(".zodiacRibbonCellImage"),
  "CSS must define .zodiacRibbonCellImage for ribbon cell photo circles"
);

assert.ok(
  moduleSource.includes(".zodiacRibbonCellImage[style]"),
  "Wrapper module dynamic CSS must include .zodiacRibbonCellImage[style] for pan/zoom support"
);

assert.ok(
  moduleSource.includes(".zodiacRibbonCell.hasImage"),
  "Wrapper module dynamic CSS must include .zodiacRibbonCell.hasImage for background cleanup"
);

console.log("Zodiac style CSS contract: all assertions passed.");
