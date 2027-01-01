"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";

import { wordPinyinKey } from "@/features/hanzihome/vocabulary-index/word-key";
import {
 analyzeContextualPronunciation,
 formatContextualReadingUnitPinyin,
 getContextualReadingUnits,
 type ContextualPronunciationAnalysis,
} from "@/lib/pronunciation/contextual-pronunciation";
import type { ReaderAnnotation, ReaderServices } from "../runtime/reader-services";
import {
 useReaderCommands,
 useReaderDisplay,
 useReaderPlaybackProgress,
 useReaderPlaybackStartOffset,
 useReaderPlaybackStatus,
 useReaderServices,
 type useReaderSegment,
} from "../runtime/reader-context";
import {
 characterLabel,
 useCharacterLabelTemplates,
 type CharacterLabelTemplates,
} from "./character-label";
import {
 indexSeparableVerbs,
 renderLearnerGrapheme,
 renderLearnerReadingUnit,
 useLearnerPinyinPeek,
 type LearnerGlyphModel,
} from "./learner-glyphs";

const readerGraphemeSegmenter = new Intl.Segmenter("zh-CN", { granularity: "grapheme" });

type ReaderGlyphSegment = NonNullable<ReturnType<typeof useReaderSegment>>;

/** Everything one Reader segment's glyph model reads during render. */
type ReaderSegmentGlyphContext = {
 segment: ReaderGlyphSegment;
 graphemes: Intl.SegmentData[];
 glyphs: ReadonlyMap<number, ContextualPronunciationAnalysis["glyphs"][number]>;
 annotations: readonly ReaderAnnotation[];
 analysis?: ContextualPronunciationAnalysis;
 inlinePinyin: boolean;
 hasPinyin: boolean;
 showPinyin: boolean;
 vocabularyByStart: LearnerGlyphModel["vocabularyByStart"];
 separableVerbByStart: LearnerGlyphModel["separableVerbByStart"];
 pinyinPeek: LearnerGlyphModel["pinyinPeek"];
 status: ReturnType<typeof useReaderPlaybackStatus>;
 progress: number;
 startOffset: number;
 services: ReturnType<typeof useReaderServices>;
 commands: ReturnType<typeof useReaderCommands>;
 textLabels: ReturnType<typeof useTranslations<"Reader.document.text">>;
 characterLabels: CharacterLabelTemplates;
};

/** Reader segment glyph state: Reader annotations, playback progress and play-from-character. */
function createReaderGlyphModel(context: ReaderSegmentGlyphContext): LearnerGlyphModel {
 const {
  segment,
  graphemes,
  glyphs,
  annotations,
  analysis,
  inlinePinyin,
  hasPinyin,
  showPinyin,
  vocabularyByStart,
  separableVerbByStart,
  pinyinPeek,
  status,
  progress,
  startOffset,
  services,
  commands,
  textLabels,
  characterLabels,
 } = context;
 const currentOffset = Math.min(
  segment.zh.length - 1,
  startOffset + (segment.zh.length - startOffset) * progress,
 );

 return {
  graphemes,
  glyphByStart: glyphs,
  rubyPinyin: inlinePinyin && showPinyin && analysis !== undefined,
  vocabularyByStart,
  separableVerbByStart,
  pinyinVisible: showPinyin && (inlinePinyin || hasPinyin),
  pinyinPeek,
  pinyinInspectable: true,
  onInspectPinyin: (glyph, element) => {
   if (analysis === undefined) return;
   services.pronunciationReview?.onInspect({
    segmentId: segment.id,
    analysis,
    glyph,
    rect: element.getBoundingClientRect(),
   });
  },
  labels: characterLabels,
  stateFor: (grapheme) => {
   const annotation = annotations.find(
    (item) =>
     item.start <= grapheme.index &&
     item.end >= grapheme.index + grapheme.segment.length &&
     segment.zh.slice(item.start, item.end) === item.text,
   );
   const sectionAllowsSpeech =
    Boolean(services.speech) &&
    !(segment.sectionId !== undefined && services.speechDisabledSectionIds?.has(segment.sectionId));
   const playable = sectionAllowsSpeech && /\p{Script=Han}/u.test(grapheme.segment);
   return {
    highlighted: annotation !== undefined,
    highlightColor: annotation?.color ?? "",
    active:
     status !== "idle" &&
     grapheme.index <= currentOffset &&
     currentOffset < grapheme.index + grapheme.segment.length,
    actionLabel: annotation
     ? textLabels("openAnnotation", { text: annotation.text })
     : playable
       ? characterLabel(characterLabels.playFromCharacter, grapheme.segment)
       : "",
    onActivate: annotation
     ? (element) => services.annotations?.onOpen(annotation, element.getBoundingClientRect())
     : undefined,
    onDoubleActivate: playable
     ? () => commands.playFromCharacter(segment.id, grapheme.index)
     : undefined,
    noteText: annotation?.noteText ?? "",
   };
  },
 };
}

/** One segment's Hanzi with ruby Pinyin, vocabulary peeks and play-from-character. */
export function ReaderSegmentGlyphs({
 segment,
 analysis,
 inlinePinyin,
 hasPinyin,
 annotations,
}: {
 segment: ReaderGlyphSegment;
 analysis?: ContextualPronunciationAnalysis;
 inlinePinyin: boolean;
 /** The segment has Pinyin on a line of its own. */
 hasPinyin: boolean;
 annotations: readonly ReaderAnnotation[];
}) {
 const { value: display } = useReaderDisplay();
 const services = useReaderServices();
 const commands = useReaderCommands();
 const progress = useReaderPlaybackProgress(segment.id);
 const status = useReaderPlaybackStatus(segment.id);
 const startOffset = useReaderPlaybackStartOffset(segment.id);
 const textLabels = useTranslations("Reader.document.text");
 const characterLabels = useCharacterLabelTemplates();
 const graphemes = useMemo(() => [...readerGraphemeSegmenter.segment(segment.zh)], [segment.zh]);
 const separableVerbByStart = useMemo(
  () => (display.showSeparableVerbs ? indexSeparableVerbs(segment.zh) : undefined),
  [display.showSeparableVerbs, segment.zh],
 );
 const vocabulary =
  display.revealMode !== "tap" && segment.kind !== "heading" ? services.vocabulary : undefined;
 const hasVocabulary = Boolean(vocabulary?.length);
 const fallbackAnalysis = useMemo(
  () =>
   (hasVocabulary || !display.showPinyin) && !analysis && /\p{Script=Han}/u.test(segment.zh)
    ? analyzeContextualPronunciation({ text: segment.zh, sourcePinyin: segment.pinyin ?? null })
    : undefined,
  [analysis, display.showPinyin, hasVocabulary, segment],
 );
 const glyphAnalysis =
  analysis ?? (fallbackAnalysis?.normalizedText === segment.zh ? fallbackAnalysis : undefined);
 const glyphs = useMemo(
  () => new Map(glyphAnalysis?.glyphs.map((glyph) => [glyph.start, glyph]) ?? []),
  [glyphAnalysis],
 );
 const readingUnits = useMemo(
  () =>
   services.pronunciationReview?.readingUnitsBySegmentId.get(segment.id) ??
   (glyphAnalysis && (hasVocabulary || !display.showPinyin)
    ? getContextualReadingUnits(glyphAnalysis)
    : []),
  [display.showPinyin, glyphAnalysis, hasVocabulary, segment.id, services.pronunciationReview],
 );
 const vocabularyByStart = useMemo<NonNullable<LearnerGlyphModel["vocabularyByStart"]>>(() => {
  const matches = new Map<number, NonNullable<ReaderServices["vocabulary"]>[number]>();
  if (!vocabulary?.length || !glyphAnalysis) return matches;
  const boundaries = new Set([0, ...readingUnits.map((unit) => unit.end)]);
  for (const item of vocabulary) {
   if (!item.word || !item.meaning.trim()) continue;
   for (
    let start = glyphAnalysis.normalizedText.indexOf(item.word);
    start >= 0;
    start = glyphAnalysis.normalizedText.indexOf(item.word, start + 1)
   ) {
    const end = start + item.word.length;
    if (!boundaries.has(start) || !boundaries.has(end)) continue;
    for (const unit of readingUnits) {
     if (unit.type !== "hanzi" || unit.start < start || unit.end > end) continue;
     const current = matches.get(unit.start);
     const lexicalPinyin = glyphs.get(unit.start)?.lexicalPinyin;
     if (
      !current ||
      item.word.length > current.word.length ||
      (current.word === item.word &&
       item.word === unit.text &&
       wordPinyinKey(item.word, item.pinyin) ===
        wordPinyinKey(
         unit.text,
         (unit.text.length === 1 ? lexicalPinyin : undefined) ??
          formatContextualReadingUnitPinyin(glyphAnalysis, unit) ??
          "",
        ))
     ) {
      matches.set(unit.start, item);
     }
    }
   }
  }
  return matches;
 }, [glyphAnalysis, glyphs, readingUnits, vocabulary]);
 const pinyinPeek = useLearnerPinyinPeek(
  glyphAnalysis !== undefined && (vocabularyByStart.size > 0 || !display.showPinyin),
 );
 if (
  status === "idle" &&
  !services.speech &&
  annotations.length === 0 &&
  !inlinePinyin &&
  !pinyinPeek
 ) {
  return segment.zh;
 }

 const glyphModel = createReaderGlyphModel({
  segment,
  graphemes,
  glyphs,
  annotations,
  analysis,
  inlinePinyin,
  hasPinyin,
  showPinyin: display.showPinyin,
  vocabularyByStart,
  separableVerbByStart,
  pinyinPeek,
  status,
  progress,
  startOffset,
  services,
  commands,
  textLabels,
  characterLabels,
 });
 return glyphAnalysis !== undefined && readingUnits.length > 0
  ? readingUnits.map((unit) => renderLearnerReadingUnit(glyphModel, glyphAnalysis, unit))
  : graphemes.map((grapheme, index) => renderLearnerGrapheme(glyphModel, grapheme, index));
}
