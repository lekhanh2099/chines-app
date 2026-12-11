"use client";

import { memo, useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { LearnerHanziText } from "@/components/patterns/learner-text";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { wordPinyinKey } from "@/features/hanzihome/vocabulary-index/word-key";
import { cn } from "@/lib/utils";
import {
 analyzeContextualPronunciation,
 formatContextualReadingPinyin,
 formatContextualReadingUnitPinyin,
 formatContextualSpokenPinyin,
 getContextualReadingUnits,
} from "@/lib/pronunciation/contextual-pronunciation";
import { captureReaderSelection } from "../runtime/reader-selection";
import type { ReaderServices } from "../runtime/reader-services";
import type { LearnerGlyphModel } from "./learner-glyphs";
import { getReaderTypographyStyle } from "./reader-typography";
import {
 indexSeparableVerbs,
 renderLearnerGrapheme,
 renderLearnerReadingUnit,
 useLearnerPinyinPeek,
} from "./learner-glyphs";
import { createReaderGlyphModel } from "./ReaderSegmentGlyphs";
import { nextAvailableRevealStage, type RevealStage } from "../model/progressive-reveal";
import {
 useReaderCommands,
 useReaderDisplay,
 useReaderPlaybackProgress,
 useReaderPlaybackStatus,
 useReaderPlaybackStartOffset,
 useReaderRegistry,
 useReaderSegment,
 useReaderSegmentIsActive,
 useReaderServices,
} from "../runtime/reader-context";

export const ReaderSegment = memo(function ReaderSegment({ segmentId }: { segmentId: string }) {
 const commands = useReaderCommands();
 const { value: display } = useReaderDisplay();
 const services = useReaderServices();
 const registry = useReaderRegistry();
 const segment = useReaderSegment(segmentId);
 const active = useReaderSegmentIsActive(segmentId);
 const progress = useReaderPlaybackProgress(segmentId);
 const status = useReaderPlaybackStatus(segmentId);
 const isPlayingSegment = status !== "idle";
 const startOffset = useReaderPlaybackStartOffset(segmentId);
 const graphemes = useMemo(
  () => [...new Intl.Segmenter("zh-CN", { granularity: "grapheme" }).segment(segment?.zh ?? "")],
  [segment?.zh],
 );
 const separableVerbByStart = useMemo(
  () => (display.showSeparableVerbs ? indexSeparableVerbs(segment?.zh ?? "") : undefined),
  [display.showSeparableVerbs, segment?.zh],
 );
 const textLabels = useTranslations("Reader.document.text");
 const toolsLabels = useTranslations("Reader.study.chrome.tools");
 const [stage, setStage] = useState<RevealStage>(0);
 const selectionStart = useRef<{ x: number; y: number }>(undefined);
 const providedAnalysis = services.pronunciationReview?.analyses.get(segmentId);
 const analysis = providedAnalysis?.normalizedText === segment?.zh ? providedAnalysis : undefined;
 const vocabulary =
  display.revealMode !== "tap" && segment?.kind !== "heading" ? services.vocabulary : undefined;
 const hasVocabulary = Boolean(vocabulary?.length);
 const fallbackAnalysis = useMemo(
  () =>
   (hasVocabulary || !display.showPinyin) &&
   !analysis &&
   segment &&
   /\p{Script=Han}/u.test(segment.zh)
    ? analyzeContextualPronunciation({ text: segment.zh, sourcePinyin: segment.pinyin ?? null })
    : undefined,
  [analysis, display.showPinyin, hasVocabulary, segment],
 );
 const glyphAnalysis =
  analysis ?? (fallbackAnalysis?.normalizedText === segment?.zh ? fallbackAnalysis : undefined);
 const glyphs = useMemo(
  () => new Map(glyphAnalysis?.glyphs.map((glyph) => [glyph.start, glyph]) ?? []),
  [glyphAnalysis],
 );
 const readingUnits = useMemo(
  () =>
   services.pronunciationReview?.readingUnitsBySegmentId.get(segmentId) ??
   (glyphAnalysis && (hasVocabulary || !display.showPinyin)
    ? getContextualReadingUnits(glyphAnalysis)
    : []),
  [display.showPinyin, glyphAnalysis, hasVocabulary, segmentId, services.pronunciationReview],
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
 const annotations =
  services.annotations?.items.filter((item) => item.segmentId === segmentId) ?? [];
 const register = useCallback(
  (element: HTMLElement | null) => registry.set(segmentId, element),
  [registry, segmentId],
 );
 if (!segment) return null;
 const tapMode = display.revealMode === "tap";
 const inlinePinyin =
  !tapMode &&
  analysis !== undefined &&
  (!segment.pinyin ||
   segment.pinyin === formatContextualSpokenPinyin(analysis) ||
   segment.pinyin === formatContextualReadingPinyin(analysis) ||
   analysis.sourcePinyinStatus === "aligned" ||
   analysis.glyphs.some((glyph) => glyph.evidence.includes("manual-override")));
 const nextStage = nextAvailableRevealStage(stage, {
  hasPinyin: Boolean(segment.pinyin),
  hasMeaning: Boolean(segment.vi),
 });
 const captureSelection = (element: HTMLElement) => {
  if (!services.lookup && !services.annotations) return;
  const selection = captureReaderSelection(element, segment);
  if (!selection) return;
  if (services.annotations) services.annotations.onSelection(selection);
  else services.lookup?.(selection);
 };
 const glyphModel = createReaderGlyphModel({
  segment,
  segmentId,
  graphemes,
  glyphs,
  annotations,
  analysis,
  inlinePinyin,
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
 });
 const hanziContent = (
  <LearnerHanziText
   as={segment.kind === "heading" ? "h3" : "p"}
   variant={segment.kind === "heading" ? "sectionTitle" : "body"}
   leading="learner"
   wrapping="preWrap"
   style={getReaderTypographyStyle(display)}
   data-reader-source
   hidden={tapMode && stage !== 0}
   aria-hidden={tapMode && stage !== 0}
  >
   {services.speech || annotations.length > 0 || inlinePinyin || pinyinPeek
    ? glyphAnalysis !== undefined && readingUnits.length > 0
     ? readingUnits.map((unit) => renderLearnerReadingUnit(glyphModel, glyphAnalysis, unit))
     : graphemes.map((grapheme, index) => renderLearnerGrapheme(glyphModel, grapheme, index))
    : segment.zh}
  </LearnerHanziText>
 );
 const content = (
  <article
   ref={register}
   data-reader-segment={segmentId}
   data-active={active}
   data-playback-status={status}
   aria-current={active ? "true" : undefined}
   data-no-inspector="true"
   className={cn(
    "grid min-w-0 rounded-lg px-2.5 py-3.5 transition-colors sm:px-3.5 sm:py-4",
    services.compactContent ? "gap-1.5" : "gap-2",
    isPlayingSegment ? "bg-surface" : "hover:bg-surface/60",
   )}
   onMouseDown={(event) => {
    selectionStart.current = { x: event.clientX, y: event.clientY };
   }}
   onMouseUp={(event) => {
    const start = selectionStart.current;
    selectionStart.current = undefined;
    // Clicking within a previous selection can leave that range active.
    if (event.detail >= 2 || (start?.x === event.clientX && start.y === event.clientY)) return;
    captureSelection(event.currentTarget);
   }}
   onTouchEnd={(event) => captureSelection(event.currentTarget)}
   onKeyUp={(event) => captureSelection(event.currentTarget)}
  >
   {segment.speaker?.label || segment.role ? (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     {segment.speaker?.label ? (
      <Typography variant="caption" tone="secondary" weight="semibold">
       {segment.speaker.label}
      </Typography>
     ) : null}
     {segment.role ? (
      <Typography variant="caption" tone="muted">
       {segment.role}
      </Typography>
     ) : null}
    </div>
   ) : null}
   <div className="grid min-w-0 gap-2">
    {services.renderHanzi ? (
     <div hidden={tapMode && stage !== 0} aria-hidden={tapMode && stage !== 0}>
      {services.renderHanzi({ segment, content: hanziContent })}
     </div>
    ) : (
     hanziContent
    )}
    {(tapMode ? stage === 1 : display.showPinyin && !inlinePinyin) && segment.pinyin ? (
     <Typography lang="zh-Latn-pinyin" tone="muted" wrapping="preWrap">
      {segment.pinyin}
     </Typography>
    ) : null}
    {(tapMode ? stage === 2 : display.showMeaning) && segment.vi ? (
     <div className="border-l border-border-default pl-3">
      <Typography variant="bodySmall" tone="muted" leading="standard" wrapping="preWrap">
       {segment.vi}
      </Typography>
     </div>
    ) : null}
    {tapMode ? (
     <Button
      variant="ghost"
      size="touch"
      disabled={nextStage === stage}
      onClick={() => setStage(nextStage)}
     >
      {toolsLabels("revealNext")}
     </Button>
    ) : null}
   </div>
   {isPlayingSegment ? (
    <Typography variant="caption" tone="muted" aria-live="off">
     {Math.round(progress * 100)}%
    </Typography>
   ) : null}
  </article>
 );
 return services.renderSegment ? services.renderSegment({ segment, content }) : content;
});
