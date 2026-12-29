"use client";

import { useLearnedReadings } from "@/features/hanzihome/pronunciation/LearnedReadingsProvider";
import { useMemo, type ComponentProps, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import {
 PinyinText,
 ReaderHanziText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { cn } from "@/lib/utils";
import { useLessonAnnotationContext } from "@/features/hanzihome/annotations/LessonAnnotationProvider";
import type { ProgressiveStudyText } from "@/features/hanzihome/components/lesson-overview/ProgressiveStudyText";
import type { ReaderAnnotationRow } from "@/features/reading/model/reading-annotation.schemas";
import {
 characterLabel,
 useCharacterLabelTemplates,
} from "@/features/reader/components/character-label";
import {
 indexSeparableVerbs,
 renderLearnerGrapheme,
 renderLearnerReadingUnit,
 useLearnerPinyinPeek,
 type LearnerGlyphModel,
} from "@/features/reader/components/learner-glyphs";
import { useOptionalMandarinTtsControls } from "@/features/speech/MandarinTtsProvider";
import { DEFAULT_LESSON_DISPLAY_MODE } from "@/features/hanzihome/components/lesson-overview/types";

import type {
 ContextualPronunciationAnalysis,
 ContextualPronunciationGlyph,
} from "@/features/hanzihome/pronunciation/contextual-pronunciation";
import {
 analyzeContextualPronunciation,
 formatContextualReadingPinyin,
 formatContextualSpokenPinyin,
 getContextualReadingUnits,
} from "@/features/hanzihome/pronunciation/contextual-pronunciation";

const readerGraphemeSegmenter = new Intl.Segmenter("zh-CN", { granularity: "grapheme" });

type ContextualReaderTextProps = {
 analysis: ContextualPronunciationAnalysis;
 activeCharacterIndex?: number;
 displayMode: LessonDisplayMode;
 className?: string;
 showPinyin?: boolean;
 pinyinPresentation?: "ruby" | "paragraph";
 sourcePinyin?: string;
 inline?: boolean;
 speakable?: boolean;
 keyword?: string;
 annotationTarget?: ComponentProps<typeof ProgressiveStudyText>["annotationTarget"];
 paragraphId?: string;
 readerAnnotations?: readonly ReaderAnnotationRow[];
 onOpenReaderAnnotation?: (annotation: ReaderAnnotationRow, rect: DOMRect) => void;
 onGlyphClick?: (start: number, end: number) => void;
 onGlyphInspect?: (glyph: ContextualPronunciationGlyph, rect: DOMRect) => void;
};

/** One line of reader Hanzi: the same typography whether or not its characters are interactive. */
export function ReaderHanziLine({
 displayMode,
 annotationTarget,
 children,
}: Pick<ContextualReaderTextProps, "displayMode" | "annotationTarget"> & { children: ReactNode }) {
 return (
  <ReaderHanziText
   displayMode={displayMode}
   tone="default"
   leading="learner"
   wrapping="preWrap"
   className="min-w-0"
   data-reader-hanzi-content="true"
   data-study-annotation-node={annotationTarget ? "true" : undefined}
   data-lesson-id={annotationTarget?.lessonId}
   data-node-type={annotationTarget?.nodeType}
   data-node-id={annotationTarget?.nodeId}
  >
   {children}
  </ReaderHanziText>
 );
}

export function ContextualReaderText({
 analysis,
 activeCharacterIndex = -1,
 displayMode,
 className,
 showPinyin = displayMode.showPinyin,
 pinyinPresentation = "ruby",
 sourcePinyin,
 inline = false,
 speakable = true,
 keyword,
 annotationTarget,
 paragraphId,
 readerAnnotations = [],
 onOpenReaderAnnotation,
 onGlyphClick,
 onGlyphInspect,
}: ContextualReaderTextProps) {
 const t = useTranslations("Reader.document.text");
 const characterLabels = useCharacterLabelTemplates();
 const tts = useOptionalMandarinTtsControls();
 const pinyinPeek = useLearnerPinyinPeek(!showPinyin);
 const annotationContext = useLessonAnnotationContext();
 const annotations =
  annotationTarget && annotationContext
   ? annotationContext.getAnnotations(annotationTarget, analysis.normalizedText)
   : [];
 const glyphByStart = useMemo(
  () => new Map(analysis.glyphs.map((glyph) => [glyph.start, glyph])),
  [analysis.glyphs],
 );
 const graphemes = useMemo(
  () => [...readerGraphemeSegmenter.segment(analysis.normalizedText)],
  [analysis.normalizedText],
 );
 const separableVerbByStart = useMemo(
  // Inline word headings stay plain; separable verbs are marked in running text.
  () =>
   inline || !displayMode.showSeparableVerbs
    ? undefined
    : indexSeparableVerbs(analysis.normalizedText),
  [analysis.normalizedText, displayMode.showSeparableVerbs, inline],
 );
 const emphasis = useMemo(() => {
  const ranges = new Set<number>();
  if (!keyword) return ranges;
  let start = analysis.normalizedText.indexOf(keyword);
  while (start >= 0) {
   for (let index = start; index < start + keyword.length; index += 1) ranges.add(index);
   start = analysis.normalizedText.indexOf(keyword, start + keyword.length);
  }
  return ranges;
 }, [analysis.normalizedText, keyword]);
 const readingUnits = useMemo(
  () => (displayMode.autoDetectPinyin || !showPinyin ? getContextualReadingUnits(analysis) : []),
  [analysis, displayMode.autoDetectPinyin, showPinyin],
 );
 const hasManualOverride = analysis.glyphs.some((glyph) =>
  glyph.evidence.includes("manual-override"),
 );
 const sourcePinyinAvailable = Boolean(sourcePinyin?.trim());
 const resolvedPinyinPresentation =
  !displayMode.autoDetectPinyin &&
  sourcePinyinAvailable &&
  analysis.sourcePinyinStatus !== "aligned"
   ? "paragraph"
   : pinyinPresentation;

 const glyphModel: LearnerGlyphModel = {
  graphemes,
  glyphByStart,
  rubyPinyin: !inline && resolvedPinyinPresentation !== "paragraph" && showPinyin,
  pinyinVisible: showPinyin,
  pinyinPeek,
  separableVerbByStart,
  pinyinInspectable: Boolean(onGlyphInspect),
  onInspectPinyin: (glyph, element) => onGlyphInspect?.(glyph, element.getBoundingClientRect()),
  labels: characterLabels,
  stateFor: (grapheme, index) => {
   const glyph = glyphByStart.get(grapheme.index);
   const annotation = annotations.find(
    (candidate) =>
     candidate.resolvedStartOffset <= grapheme.index &&
     candidate.resolvedEndOffset >= grapheme.index + grapheme.segment.length,
   );
   const readerAnnotation = readerAnnotations.find(
    (candidate) =>
     (paragraphId === undefined ||
      candidate.paragraph_id === null ||
      candidate.paragraph_id === paragraphId) &&
     candidate.start_offset !== null &&
     candidate.end_offset !== null &&
     candidate.start_offset <= grapheme.index &&
     candidate.end_offset >= grapheme.index + grapheme.segment.length &&
     analysis.normalizedText.slice(candidate.start_offset, candidate.end_offset) ===
      candidate.selected_text,
   );
   const canSpeak = speakable && glyph !== undefined && Boolean(onGlyphClick || tts);
   return {
    highlighted: Boolean(annotation || readerAnnotation),
    highlightColor: readerAnnotation?.color || (annotation ? "yellow" : ""),
    active: index === activeCharacterIndex,
    emphasized: emphasis.has(grapheme.index),
    actionLabel: annotation
     ? t("openAnnotation", { text: annotation.selectedText })
     : readerAnnotation
       ? t("openAnnotation", { text: readerAnnotation.selected_text })
       : canSpeak
         ? characterLabel(characterLabels.playFromCharacter, grapheme.segment)
         : "",
    onActivate: annotation
     ? () => annotationContext?.openAnnotation(annotation)
     : readerAnnotation
       ? (element) => onOpenReaderAnnotation?.(readerAnnotation, element.getBoundingClientRect())
       : undefined,
    onDoubleActivate:
     canSpeak && glyph
      ? () => {
         if (onGlyphClick) onGlyphClick(glyph.start, glyph.end);
         else if (tts) {
          const requestText = analysis.normalizedText.slice(inline ? 0 : glyph.start).trim();
          if ((tts.isSpeaking || tts.isLoading) && tts.speakingRequestText === requestText) {
           tts.stop();
          } else {
           tts.speakSequence([requestText]);
          }
         }
        }
      : undefined,
    noteText: "",
   };
  },
 };

 const hanzi =
  readingUnits.length > 0
   ? readingUnits.map((unit) => renderLearnerReadingUnit(glyphModel, analysis, unit))
   : graphemes.map((grapheme, index) => renderLearnerGrapheme(glyphModel, grapheme, index));

 if (inline) return <>{hanzi}</>;

 return (
  <div className={cn("grid min-w-0 gap-1", className)}>
   <ReaderHanziLine displayMode={displayMode} annotationTarget={annotationTarget}>
    {hanzi}
   </ReaderHanziLine>
   {resolvedPinyinPresentation === "paragraph" && showPinyin ? (
    <PinyinText variant="bodySmall" tone="muted" wrapping="preWrap">
     {!displayMode.autoDetectPinyin && sourcePinyin && !hasManualOverride
      ? sourcePinyin
      : displayMode.autoDetectPinyin
        ? formatContextualReadingPinyin(analysis)
        : formatContextualSpokenPinyin(analysis)}
    </PinyinText>
   ) : null}
  </div>
 );
}

/** The same actions inside existing word headings and typography wrappers. */
export function ContextualHanzi({
 text,
 pinyin,
 pinyinVisible = false,
 onSpeak,
 keyword,
}: {
 text: string;
 pinyin?: string;
 pinyinVisible?: boolean;
 onSpeak?: () => void;
 keyword?: string;
}) {
 const learnedReadings = useLearnedReadings();
 const analysis = useMemo(
  () =>
   analyzeContextualPronunciation({
    text,
    sourcePinyin: pinyin ?? null,
    overrides: learnedReadings({ placeId: "", text, sourcePinyin: pinyin }),
   }),
  [learnedReadings, pinyin, text],
 );
 return (
  <ContextualReaderText
   key={analysis.normalizedText}
   analysis={analysis}
   displayMode={DEFAULT_LESSON_DISPLAY_MODE}
   showPinyin={pinyinVisible}
   inline
   onGlyphClick={onSpeak}
   keyword={keyword}
  />
 );
}
