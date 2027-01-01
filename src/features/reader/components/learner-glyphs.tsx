"use client";

import {
 Fragment,
 useCallback,
 useEffect,
 useRef,
 useState,
 type KeyboardEvent,
 type MouseEvent,
 type ReactNode,
} from "react";
import type { ReaderServices } from "../runtime/reader-services";

import { Typography } from "@/components/ui/display/typography";
import { glyphActionClassName } from "@/components/ui/focus-ring";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlays/tooltip";
import { cn } from "@/lib/utils";
import { isPinyinSelectionActive, selectablePinyinAttribute } from "../runtime/pinyin-selection";
import { characterLabel, type CharacterLabelTemplates } from "./character-label";
import {
 formatContextualPinyinRange,
 formatContextualReadingUnitPinyin,
 shouldSeparatePinyinSyllables,
 type ContextualPronunciationAnalysis,
 type ContextualPronunciationGlyph,
 type ContextualReadingUnit,
} from "@/lib/pronunciation/contextual-pronunciation";
import { findSeparableVerbs, type SeparableVerbMatch } from "@/lib/pronunciation/separable-verbs";

/** What one grapheme shows and does; each learner text surface resolves it from its own annotations and playback. */
export type LearnerGlyphState = {
 /** The grapheme is inside an annotation. */
 highlighted: boolean;
 /** Annotation highlight color; empty for the default highlight. */
 highlightColor: string;
 /** The grapheme is the current playback position. */
 active: boolean;
 emphasized?: boolean;
 /** Accessible name of the grapheme action; empty when the grapheme is not interactive. */
 actionLabel: string;
 onActivate?: (element: HTMLElement) => void;
 onDoubleActivate?: (element: HTMLElement) => void;
 /** Annotation note shown in a tooltip; empty for none. */
 noteText: string;
};

/** Shared rendering inputs for one line of learner Hanzi with optional ruby Pinyin. */
export type LearnerGlyphModel = {
 graphemes: readonly Intl.SegmentData[];
 glyphByStart: ReadonlyMap<number, ContextualPronunciationGlyph>;
 /** Render Pinyin as ruby above each glyph instead of as a separate line. */
 rubyPinyin: boolean;
 vocabularyByStart?: ReadonlyMap<number, NonNullable<ReaderServices["vocabulary"]>[number]>;
 pinyinVisible?: boolean;
 pinyinPeek?: {
  keys: ReadonlySet<string>;
  trigger: (key: string) => void;
  clear: (key: string) => void;
  hold: (key: string) => void;
 };
 stateFor: (grapheme: Intl.SegmentData, index: number) => LearnerGlyphState;
 /** Separable verb (离合词) occurrence covering each code-unit offset of its verb and object parts. */
 separableVerbByStart?: ReadonlyMap<number, SeparableVerbMatch>;
 pinyinInspectable: boolean;
 onInspectPinyin: (glyph: ContextualPronunciationGlyph, element: HTMLElement) => void;
 labels: CharacterLabelTemplates;
};

type LearnerWordPeek = { key: string; start: number; word: string; pinyin: string };

const rubyTextClassName = "font-pinyin reader-ruby-rt";

/** Indexes every separable verb occurrence of a text by the offsets of its two parts. */
export function indexSeparableVerbs(text: string): ReadonlyMap<number, SeparableVerbMatch> {
 const index = new Map<number, SeparableVerbMatch>();
 for (const match of findSeparableVerbs(text)) {
  for (let offset = match.verbStart; offset < match.verbEnd; offset += 1) index.set(offset, match);
  for (let offset = match.objectStart; offset < match.objectEnd; offset += 1) {
   index.set(offset, match);
  }
 }
 return index;
}

function separableVerbKey(match: SeparableVerbMatch): string {
 return `${match.verbStart}:${match.objectEnd}`;
}

type SeparableVerbColors = { pinyin: string; hanzi: string };

const verbObjectColors: SeparableVerbColors = {
 pinyin: "text-info-text",
 hanzi: "decoration-info",
};

// Literal class names per structure id, so Tailwind sees every one of them.
const separableVerbColorsByStructure = new Map<string, SeparableVerbColors>([
 ["verb-object", verbObjectColors],
 [
  "verb-complement",
  {
   pinyin: "text-accent-text",
   hanzi: "decoration-accent-text",
  },
 ],
 [
  "subject-predicate",
  {
   pinyin: "text-success-text",
   hanzi: "decoration-success",
  },
 ],
]);

/** Pinyin and Hanzi color classes of one separable word structure, by its id. */
export function separableVerbStructureColors(structureId: string): SeparableVerbColors {
 return separableVerbColorsByStructure.get(structureId) ?? verbObjectColors;
}

function separableVerbColors(match: SeparableVerbMatch): SeparableVerbColors {
 return separableVerbStructureColors(match.structure.id);
}

function isJoinedSeparableObjectStart(model: LearnerGlyphModel, start: number): boolean {
 const match = model.separableVerbByStart?.get(start);
 return match !== undefined && match.objectStart === start && match.verbEnd === start;
}

export function useLearnerPinyinPeek(enabled: boolean): LearnerGlyphModel["pinyinPeek"] {
 const [keys, setKeys] = useState<ReadonlySet<string>>(() => new Set());
 const timersRef = useRef(new Map<string, number>());
 useEffect(() => {
  const timers = timersRef.current;
  return () => {
   timers.forEach((timer) => window.clearTimeout(timer));
   timers.clear();
  };
 }, []);

 const hold = useCallback((key: string) => {
  window.clearTimeout(timersRef.current.get(key));
  timersRef.current.delete(key);
 }, []);

 const clear = useCallback(
  (key: string) => {
   hold(key);
   setKeys((current) => {
    if (!current.has(key)) return current;
    const next = new Set(current);
    next.delete(key);
    return next;
   });
  },
  [hold],
 );

 const trigger = useCallback(
  (key: string) => {
   timersRef.current.forEach((timer) => window.clearTimeout(timer));
   timersRef.current.clear();
   setKeys((current) => (current.has(key) ? current : new Set([key])));
   timersRef.current.set(
    key,
    window.setTimeout(() => clear(key), 3000),
   );
  },
  [clear],
 );
 return enabled ? { keys, clear, trigger, hold } : undefined;
}

function findFirstGraphemeIndexAtOrAfter(
 graphemes: readonly Intl.SegmentData[],
 start: number,
): number {
 let low = 0;
 let high = graphemes.length;
 while (low < high) {
  const mid = (low + high) >> 1;
  const item = graphemes[mid];
  if (item !== undefined && item.index < start) low = mid + 1;
  else high = mid;
 }
 return low;
}

function activateFromClick(
 event: MouseEvent<HTMLElement>,
 activate: (element: HTMLElement) => void,
) {
 event.stopPropagation();
 if (event.currentTarget.ownerDocument.getSelection()?.isCollapsed === false) return;
 activate(event.currentTarget);
}

function activateFromKey(
 event: KeyboardEvent<HTMLElement>,
 activate: (element: HTMLElement) => void,
) {
 if (event.key !== "Enter" && event.key !== " ") return;
 event.preventDefault();
 event.stopPropagation();
 activate(event.currentTarget);
}

function renderPinyin(
 model: LearnerGlyphModel,
 glyph: ContextualPronunciationGlyph,
 character: string,
 text: string,
) {
 const separableVerb = model.separableVerbByStart?.get(glyph.start);
 const separableColor = separableVerb ? separableVerbColors(separableVerb).pinyin : undefined;
 if (!model.pinyinInspectable) {
  return (
   <span key={`${glyph.start}:${glyph.end}`} className={separableColor}>
    {text}
   </span>
  );
 }
 const needsPronunciationReview = glyph.isPolyphonic && !glyph.evidence.includes("manual-override");
 const inspect = (element: HTMLElement) => model.onInspectPinyin(glyph, element);
 return (
  <span
   key={`${glyph.start}:${glyph.end}`}
   role="button"
   tabIndex={0}
   className={cn(
    glyphActionClassName,
    separableColor ?? (needsPronunciationReview && "text-warning"),
   )}
   aria-label={characterLabel(
    needsPronunciationReview ? model.labels.inspectUnconfirmedPinyin : model.labels.inspectPinyin,
    character,
   )}
   title={glyph.alternatives.length > 1 ? glyph.alternatives.join(", ") : undefined}
   onClick={(event) => {
    event.stopPropagation();
    // A drag that selected Pinyin ends in a click; it must not open the inspector.
    if (isPinyinSelectionActive() && window.getSelection()?.isCollapsed === false) return;
    inspect(event.currentTarget);
   }}
   onKeyDown={(event) => activateFromKey(event, inspect)}
  >
   {text}
  </span>
 );
}

function renderWordPeek(model: LearnerGlyphModel, peek: LearnerWordPeek, children: ReactNode) {
 const term = model.vocabularyByStart?.get(peek.start);
 const pinyin =
  term?.word && term.word !== peek.word ? term.pinyin || peek.pinyin : peek.pinyin || term?.pinyin;
 const showPinyin = !model.pinyinVisible && Boolean(pinyin);
 const open = model.pinyinPeek?.keys.has(peek.key);
 return (
  <span key={peek.key} className="relative inline-block">
   {children}
   {open && (showPinyin || term) ? (
    <span
     data-reader-pinyin=""
     data-reader-word-peek=""
     data-no-inspector=""
     className="absolute bottom-full z-20 grid w-max gap-1 rounded-lg bg-surface-raised py-2.5 pr-3 pl-5 text-start font-sans tracking-normal wrap-anywhere whitespace-normal text-foreground select-text shadow-tactile-pill before:pointer-events-none before:absolute before:inset-y-2.5 before:left-2 before:w-0.5 before:rounded-full before:bg-border-strong"
     onPointerEnter={() => model.pinyinPeek?.hold(peek.key)}
     onPointerDown={() => model.pinyinPeek?.hold(peek.key)}
     onMouseDown={(event) => event.stopPropagation()}
     onMouseUp={(event) => event.stopPropagation()}
     onTouchEnd={(event) => event.stopPropagation()}
     onClick={(event) => event.stopPropagation()}
     ref={(element) => {
      const anchor = element?.parentElement;
      const view = element?.ownerDocument.defaultView;
      if (!element || !anchor || !view) return;
      const position = () => {
       const { left, top, bottom } = anchor.getBoundingClientRect();
       const viewport = element.ownerDocument.documentElement;
       let clipLeft = 0;
       let clipRight = viewport.clientWidth;
       let clipTop = 0;
       let clipBottom = viewport.clientHeight;
       for (
        let parent = anchor.parentElement;
        parent && parent !== viewport;
        parent = parent.parentElement
       ) {
        const { overflowX, overflowY } = view.getComputedStyle(parent);
        if (overflowX === "visible" && overflowY === "visible") continue;
        const rect = parent.getBoundingClientRect();
        if (overflowX !== "visible") {
         const start = rect.left + parent.clientLeft;
         clipLeft = Math.max(clipLeft, start);
         clipRight = Math.min(clipRight, start + parent.clientWidth);
        }
        if (overflowY !== "visible") {
         clipTop = Math.max(clipTop, rect.top);
         clipBottom = Math.min(clipBottom, rect.bottom);
        }
       }
       element.style.maxWidth = `min(${term ? "18rem" : "11rem"}, ${clipRight - clipLeft}px - 1rem)`;
       const { width, height } = element.getBoundingClientRect();
       const spaceAbove = top - clipTop;
       const spaceBelow = clipBottom - bottom;
       const placeBelow = height > spaceAbove && spaceBelow > spaceAbove;
       element.style.top = placeBelow ? "100%" : "";
       element.style.bottom = placeBelow ? "auto" : "";
       // A translated box can still extend the reader's scrollable width at the end of a line.
       element.style.left = `clamp(calc(${clipLeft - left}px + 0.5rem), calc(50% - ${width / 2}px), calc(${clipRight - left - width}px - 0.5rem))`;
      };
      position();
      const document = element.ownerDocument;
      const hasSelection = () => {
       const selection = document.getSelection();
       return Boolean(
        selection &&
        !selection.isCollapsed &&
        element.contains(selection.anchorNode) &&
        element.contains(selection.focusNode),
       );
      };
      const resume = () => {
       if (!hasSelection()) model.pinyinPeek?.trigger(peek.key);
      };
      let selected = hasSelection();
      const handleSelectionChange = () => {
       const next = hasSelection();
       if (next === selected) return;
       selected = next;
       if (selected) model.pinyinPeek?.hold(peek.key);
       else if (!element.matches(":hover")) resume();
      };
      const observer = new ResizeObserver(position);
      observer.observe(element);
      if (anchor.parentElement) observer.observe(anchor.parentElement);
      element.addEventListener("pointerleave", resume);
      document.addEventListener("selectionchange", handleSelectionChange);
      return () => {
       observer.disconnect();
       element.removeEventListener("pointerleave", resume);
       document.removeEventListener("selectionchange", handleSelectionChange);
      };
     }}
    >
     {showPinyin ? (
      <span
       data-reader-pinyin-peek=""
       lang="zh-Latn-pinyin"
       aria-hidden="true"
       className="font-pinyin text-sm font-semibold leading-tight"
      >
       {pinyin}
      </span>
     ) : null}
     {term ? (
      <Typography
       as="span"
       variant="bodySmall"
       tone="default"
       weight="normal"
       leading="tight"
       role="status"
       data-reader-meaning-peek=""
       lang="vi"
      >
       {term.meaning}
      </Typography>
     ) : null}
    </span>
   ) : null}
  </span>
 );
}

/** One grapheme: interactive/highlighted Hanzi, an optional note tooltip and optional ruby Pinyin. */
export function renderLearnerGrapheme(
 model: LearnerGlyphModel,
 grapheme: Intl.SegmentData,
 index: number,
 includePinyin = true,
 readingUnitPeek?: LearnerWordPeek,
) {
 const state = model.stateFor(grapheme, index);
 const glyph = model.glyphByStart.get(grapheme.index);
 const separableVerb = model.separableVerbByStart?.get(grapheme.index);
 const separableKey = separableVerb ? separableVerbKey(separableVerb) : undefined;
 const peek = model.pinyinPeek;
 const wordPeek = readingUnitPeek ?? {
  key: String(grapheme.index),
  start: grapheme.index,
  word: grapheme.segment,
  pinyin: includePinyin ? (glyph?.spokenPinyin ?? "") : "",
 };
 const term = model.vocabularyByStart?.get(wordPeek.start);
 const canPeek = Boolean(peek && (term || (!model.pinyinVisible && wordPeek.pinyin)));
 const peekAction =
  peek && canPeek && !state.onActivate ? () => peek.trigger(wordPeek.key) : undefined;
 const actionLabel = peekAction
  ? characterLabel(
     term
      ? model.pinyinVisible
       ? model.labels.peekMeaning
       : model.labels.peekPinyinAndMeaning
      : model.labels.peekPinyin,
     grapheme.segment,
    )
  : state.actionLabel;
 const interactive = actionLabel !== "";
 const activate = state.onActivate ?? peekAction;
 const play = state.onDoubleActivate;
 const playGlyph = play
  ? (element: HTMLElement) => {
     element.ownerDocument.getSelection()?.removeAllRanges();
     if (canPeek) peek?.clear(wordPeek.key);
     play(element);
    }
  : undefined;
 const hanzi = (
  <span
   key={grapheme.index}
   className={cn(
    "select-text",
    interactive && glyphActionClassName,
    interactive && "pointer-events-auto",
    play && "inline-block touch-manipulation",
    state.highlighted && "reading-highlight",
    state.active && "reading-progress-highlight",
    separableVerb && [
     "underline decoration-[1.5px] underline-offset-[0.22em]",
     separableVerbColors(separableVerb).hanzi,
    ],
   )}
   data-color={state.highlightColor || undefined}
   data-separable-verb={separableKey}
   role={interactive ? "button" : undefined}
   tabIndex={interactive ? 0 : undefined}
   aria-label={interactive ? actionLabel : undefined}
   aria-description={
    play ? characterLabel(model.labels.playFromCharacterDoubleClick, grapheme.segment) : undefined
   }
   aria-current={state.active ? "true" : undefined}
   onClick={
    interactive && activate
     ? (event) => {
        if (state.onDoubleActivate && event.detail >= 2) {
         event.stopPropagation();
         return;
        }
        activateFromClick(event, activate);
       }
     : undefined
   }
   onDoubleClick={
    playGlyph
     ? (event) => {
        event.stopPropagation();
        playGlyph(event.currentTarget);
       }
     : undefined
   }
   onKeyDown={
    interactive
     ? (event) => {
        const action =
         event.key === "Enter" && (event.shiftKey || !state.onActivate)
          ? (playGlyph ?? activate)
          : (activate ?? playGlyph);
        if (action) activateFromKey(event, action);
       }
     : undefined
   }
  >
   {grapheme.segment}
  </span>
 );
 const annotatedHanzi = state.noteText.trim() ? (
  <Tooltip key={grapheme.index}>
   <TooltipTrigger asChild>{hanzi}</TooltipTrigger>
   <TooltipContent side="top">
    <Typography as="span" variant="caption" tone="inherit" wrapping="preWrap">
     {state.noteText}
    </Typography>
   </TooltipContent>
  </Tooltip>
 ) : state.emphasized ? (
  <mark key={grapheme.index} className="bg-transparent font-black text-accent-text">
   {hanzi}
  </mark>
 ) : (
  hanzi
 );
 const content =
  includePinyin && model.rubyPinyin && glyph?.spokenPinyin ? (
   <ruby key={grapheme.index}>
    {annotatedHanzi}
    <rt className={rubyTextClassName} {...selectablePinyinAttribute}>
     {renderPinyin(model, glyph, grapheme.segment, glyph.spokenPinyin)}
    </rt>
   </ruby>
  ) : (
   annotatedHanzi
  );
 return canPeek && !readingUnitPeek ? renderWordPeek(model, wordPeek, content) : content;
}

/** One contextual reading unit: its graphemes under a single ruby with joined unit Pinyin. */
export function renderLearnerReadingUnit(
 model: LearnerGlyphModel,
 analysis: ContextualPronunciationAnalysis,
 unit: ContextualReadingUnit,
) {
 const unitEntries: Array<{ grapheme: Intl.SegmentData; index: number }> = [];
 for (
  let index = findFirstGraphemeIndexAtOrAfter(model.graphemes, unit.start);
  index < model.graphemes.length;
  index += 1
 ) {
  const grapheme = model.graphemes[index];
  if (grapheme === undefined || grapheme.index >= unit.end) break;
  unitEntries.push({ grapheme, index });
 }
 const unitPinyin =
  (model.rubyPinyin || model.pinyinPeek) && unit.type === "hanzi"
   ? formatContextualReadingUnitPinyin(analysis, unit)
   : null;
 if (unit.type !== "hanzi" || (unitPinyin === null && !model.vocabularyByStart?.has(unit.start))) {
  return unitEntries.map(({ grapheme, index }) => renderLearnerGrapheme(model, grapheme, index));
 }
 const peek = { key: unit.id, start: unit.start, word: unit.text, pinyin: unitPinyin ?? "" };
 const glyphs = unitEntries.map(({ grapheme, index }) =>
  renderLearnerGrapheme(model, grapheme, index, false, peek),
 );

 let previousPinyin = "";
 const content =
  model.rubyPinyin && unitPinyin !== null ? (
   <ruby className="whitespace-nowrap">
    {glyphs}
    <rt className={rubyTextClassName} {...selectablePinyinAttribute}>
     {unitEntries.map(({ grapheme }) => {
      const glyph = model.glyphByStart.get(grapheme.index);
      if (glyph === undefined) return null;
      const pinyin = formatContextualPinyinRange(analysis, glyph.start, glyph.end);
      // Textbooks spell a joined separable verb with a gap: 聊天 liáo tiān.
      const separator = isJoinedSeparableObjectStart(model, glyph.start)
       ? " "
       : shouldSeparatePinyinSyllables(previousPinyin, pinyin)
         ? "'"
         : "";
      previousPinyin = pinyin;
      return renderPinyin(model, glyph, grapheme.segment, `${separator}${pinyin}`);
     })}
    </rt>
   </ruby>
  ) : (
   glyphs
  );
 return (
  <Fragment key={unit.id}>
   <wbr />
   {model.pinyinPeek ? renderWordPeek(model, peek, content) : content}
  </Fragment>
 );
}
