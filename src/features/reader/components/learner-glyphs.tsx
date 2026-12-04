"use client";

import {
 Fragment,
 useEffect,
 useRef,
 useState,
 type KeyboardEvent,
 type MouseEvent,
 type ReactNode,
} from "react";
import type { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { glyphActionClassName } from "@/components/ui/focus-ring";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlays/tooltip";
import { cn } from "@/lib/utils";
import { isPinyinSelectionActive, selectablePinyinAttribute } from "../runtime/pinyin-selection";
import {
 formatContextualPinyinRange,
 formatContextualReadingUnitPinyin,
 shouldSeparatePinyinSyllables,
 type ContextualPronunciationAnalysis,
 type ContextualPronunciationGlyph,
 type ContextualReadingUnit,
} from "@/lib/pronunciation/contextual-pronunciation";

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
 pinyinPeek?: {
  keys: ReadonlySet<string>;
  trigger: (key: string) => void;
  clear: (key: string) => void;
 };
 stateFor: (grapheme: Intl.SegmentData, index: number) => LearnerGlyphState;
 pinyinInspectable: boolean;
 onInspectPinyin: (glyph: ContextualPronunciationGlyph, element: HTMLElement) => void;
 labels: ReturnType<typeof useTranslations<"Reader.document.text">>;
};

const rubyTextClassName = "font-pinyin reader-ruby-rt";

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

 if (!enabled) return undefined;

 const clear = (key: string) => {
  window.clearTimeout(timersRef.current.get(key));
  timersRef.current.delete(key);
  setKeys((current) => {
   if (!current.has(key)) return current;
   const next = new Set(current);
   next.delete(key);
   return next;
  });
 };

 return {
  keys,
  clear,
  trigger: (key) => {
   window.clearTimeout(timersRef.current.get(key));
   setKeys((current) => (current.has(key) ? current : new Set(current).add(key)));
   timersRef.current.set(
    key,
    window.setTimeout(() => clear(key), 3000),
   );
  },
 };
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
 if (!model.pinyinInspectable) {
  return <span key={`${glyph.start}:${glyph.end}`}>{text}</span>;
 }
 const needsPronunciationReview = glyph.isPolyphonic && !glyph.evidence.includes("manual-override");
 const inspect = (element: HTMLElement) => model.onInspectPinyin(glyph, element);
 return (
  <span
   key={`${glyph.start}:${glyph.end}`}
   role="button"
   tabIndex={0}
   className={cn(glyphActionClassName, needsPronunciationReview && "text-warning")}
   aria-label={model.labels(
    needsPronunciationReview ? "inspectUnconfirmedPinyin" : "inspectPinyin",
    { character },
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

function renderPinyinPeek(key: string, text: string, visible: boolean, children: ReactNode) {
 return (
  <span key={key} className="relative inline-block">
   {children}
   {visible ? (
    <span
     data-reader-pinyin=""
     data-reader-pinyin-peek=""
     lang="zh-Latn-pinyin"
     aria-hidden="true"
     className="pointer-events-none absolute bottom-full left-1/2 z-20 -translate-x-1/2 rounded-md border border-border-subtle bg-surface-raised px-1.5 py-0.5 font-pinyin text-xs font-medium leading-tight whitespace-nowrap text-foreground select-none shadow-theme-sm tactile:border-transparent tactile:shadow-tactile-pill"
    >
     {text}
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
 readingUnitPeek?: { key: string; text: string },
) {
 const state = model.stateFor(grapheme, index);
 const glyph = model.glyphByStart.get(grapheme.index);
 const peek = model.pinyinPeek;
 const peekKey = readingUnitPeek?.key ?? String(grapheme.index);
 const peekText = readingUnitPeek?.text ?? (includePinyin ? glyph?.spokenPinyin : undefined);
 const peekAction = peek && peekText && !state.onActivate ? () => peek.trigger(peekKey) : undefined;
 const actionLabel = peekAction
  ? model.labels("peekPinyin", { character: grapheme.segment })
  : state.actionLabel;
 const interactive = actionLabel !== "";
 const activate = state.onActivate ?? peekAction;
 const play = state.onDoubleActivate;
 const playGlyph = play
  ? (element: HTMLElement) => {
     element.ownerDocument.getSelection()?.removeAllRanges();
     if (peekText) peek?.clear(peekKey);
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
   )}
   data-color={state.highlightColor || undefined}
   role={interactive ? "button" : undefined}
   tabIndex={interactive ? 0 : undefined}
   aria-label={interactive ? actionLabel : undefined}
   aria-description={
    play ? model.labels("playFromCharacterDoubleClick", { character: grapheme.segment }) : undefined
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
 if (peek && peekText && !readingUnitPeek) {
  return renderPinyinPeek(peekKey, peekText, peek.keys.has(peekKey), annotatedHanzi);
 }
 if (!includePinyin || !model.rubyPinyin || !glyph?.spokenPinyin) return annotatedHanzi;
 return (
  <ruby key={grapheme.index}>
   {annotatedHanzi}
   <rt className={rubyTextClassName} {...selectablePinyinAttribute}>
    {renderPinyin(model, glyph, grapheme.segment, glyph.spokenPinyin)}
   </rt>
  </ruby>
 );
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
 if (unitPinyin === null) {
  return unitEntries.map(({ grapheme, index }) => renderLearnerGrapheme(model, grapheme, index));
 }
 if (model.pinyinPeek) {
  return renderPinyinPeek(
   unit.id,
   unitPinyin,
   model.pinyinPeek.keys.has(unit.id),
   unitEntries.map(({ grapheme, index }) =>
    renderLearnerGrapheme(model, grapheme, index, false, { key: unit.id, text: unitPinyin }),
   ),
  );
 }

 let previousPinyin = "";
 return (
  <Fragment key={unit.id}>
   <wbr />
   <ruby className="whitespace-nowrap">
    {unitEntries.map(({ grapheme, index }) => renderLearnerGrapheme(model, grapheme, index, false))}
    <rt className={rubyTextClassName} {...selectablePinyinAttribute}>
     {unitEntries.map(({ grapheme }) => {
      const glyph = model.glyphByStart.get(grapheme.index);
      if (glyph === undefined) return null;
      const pinyin = formatContextualPinyinRange(analysis, glyph.start, glyph.end);
      const separator = shouldSeparatePinyinSyllables(previousPinyin, pinyin) ? "'" : "";
      previousPinyin = pinyin;
      return renderPinyin(model, glyph, grapheme.segment, `${separator}${pinyin}`);
     })}
    </rt>
   </ruby>
  </Fragment>
 );
}
