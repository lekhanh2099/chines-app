/**
 * Ruby Pinyin is selectable on its own. A press that starts on Pinyin switches the
 * page to "Pinyin selection": only Pinyin can be selected and copied, like plain
 * text. A press anywhere else switches back, so selecting Hanzi never includes the
 * pronunciation layer and every Hanzi selection feature works as before.
 */
export const selectablePinyinAttribute = { "data-pinyin-selectable": "" };
const selectablePinyinSelector = "rt[data-pinyin-selectable]";

function modeRoot() {
 return document.documentElement;
}

/**
 * A finger selects text only after it has rested for 300 ms or more, depending on the phone. Every
 * change of the mode restyles the whole page, so a scroll or a tap that starts on Pinyin, which is
 * over sooner, must not cause one.
 */
const TOUCH_HOLD_MS = 200;

/** True while the current selection belongs to the Pinyin layer, not the source text. */
export function isPinyinSelectionActive() {
 return typeof document !== "undefined" && modeRoot().dataset.pinyinSelection === "true";
}

export function isReaderWordPeekRange(range: Range) {
 const node = range.commonAncestorContainer;
 const element = node instanceof Element ? node : node.parentElement;
 return Boolean(element?.closest("[data-reader-word-peek]"));
}

function selectedPinyin(selection: Selection) {
 if (selection.isCollapsed || selection.rangeCount === 0) return "";
 const range = selection.getRangeAt(0);
 const lines: string[][] = [];
 const previous: { line: Element | null }[] = [];
 for (const pinyin of document.querySelectorAll<HTMLElement>(selectablePinyinSelector)) {
  if (!range.intersectsNode(pinyin)) continue;
  const part = document.createRange();
  part.selectNodeContents(pinyin);
  if (part.compareBoundaryPoints(Range.START_TO_START, range) < 0) {
   part.setStart(range.startContainer, range.startOffset);
  }
  if (part.compareBoundaryPoints(Range.END_TO_END, range) > 0) {
   part.setEnd(range.endContainer, range.endOffset);
  }
  const text = part.toString().trim();
  if (!text) continue;
  const line = pinyin.closest("p, li, div");
  if (previous.length === 0 || previous[0]?.line !== line) lines.push([]);
  previous[0] = { line };
  lines.at(-1)?.push(text);
 }
 return lines.map((line) => line.join(" ")).join("\n");
}

/** Installs the page-level Pinyin selection behaviour; returns its cleanup. */
export function installPinyinSelection() {
 let touchHold = 0;
 const startMode = () => {
  modeRoot().dataset.pinyinSelection = "true";
 };
 const endTouch = () => window.clearTimeout(touchHold);
 const handlePointerDown = (event: PointerEvent) => {
  endTouch();
  const onPinyin =
   event.target instanceof Element && event.target.closest(selectablePinyinSelector);
  if (!onPinyin) delete modeRoot().dataset.pinyinSelection;
  else if (event.pointerType === "touch") {
   touchHold = window.setTimeout(startMode, TOUCH_HOLD_MS);
  } else startMode();
 };
 const handleCopy = (event: ClipboardEvent) => {
  if (!isPinyinSelectionActive() || !event.clipboardData) return;
  const selection = document.getSelection();
  const text = selection ? selectedPinyin(selection) : "";
  if (!text) return;
  event.preventDefault();
  event.stopPropagation();
  event.clipboardData.setData("text/plain", text);
 };
 document.addEventListener("pointerdown", handlePointerDown, true);
 document.addEventListener("pointerup", endTouch, true);
 // The browser cancels the touch when it becomes a scroll.
 document.addEventListener("pointercancel", endTouch, true);
 document.addEventListener("copy", handleCopy, true);
 return () => {
  endTouch();
  document.removeEventListener("pointerdown", handlePointerDown, true);
  document.removeEventListener("pointerup", endTouch, true);
  document.removeEventListener("pointercancel", endTouch, true);
  document.removeEventListener("copy", handleCopy, true);
  delete modeRoot().dataset.pinyinSelection;
 };
}
