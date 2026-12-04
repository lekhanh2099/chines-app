"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { LearnerHanziText } from "@/components/patterns/learner-text";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { cn } from "@/lib/utils";
import {
 formatContextualReadingPinyin,
 formatContextualSpokenPinyin,
} from "@/lib/pronunciation/contextual-pronunciation";
import { captureReaderSelection } from "../runtime/reader-selection";
import { getReaderTypographyStyle } from "./reader-typography";
import { renderLearnerGrapheme, renderLearnerReadingUnit } from "./learner-glyphs";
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
 const textLabels = useTranslations("Reader.document.text");
 const toolsLabels = useTranslations("Reader.study.chrome.tools");
 const [stage, setStage] = useState<RevealStage>(0);
 const [peekedKeys, setPeekedKeys] = useState<ReadonlySet<string>>(() => new Set());
 const peekTimers = useRef(new Map<string, number>());
 const selectionStart = useRef<{ x: number; y: number }>(undefined);
 useEffect(() => {
  const timers = peekTimers.current;
  return () => {
   timers.forEach((timer) => window.clearTimeout(timer));
   timers.clear();
  };
 }, []);
 const providedAnalysis = services.pronunciationReview?.analyses.get(segmentId);
 const analysis = providedAnalysis?.normalizedText === segment?.zh ? providedAnalysis : undefined;
 const glyphs = useMemo(
  () => new Map(analysis?.glyphs.map((glyph) => [glyph.start, glyph]) ?? []),
  [analysis],
 );
 const readingUnits =
  analysis === undefined
   ? []
   : (services.pronunciationReview?.readingUnitsBySegmentId.get(segmentId) ?? []);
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
 const clearPeek = (key: string) => {
  window.clearTimeout(peekTimers.current.get(key));
  peekTimers.current.delete(key);
  setPeekedKeys((keys) => {
   if (!keys.has(key)) return keys;
   const next = new Set(keys);
   next.delete(key);
   return next;
  });
 };
 const triggerPeek = (key: string) => {
  window.clearTimeout(peekTimers.current.get(key));
  setPeekedKeys((keys) => (keys.has(key) ? keys : new Set(keys).add(key)));
  peekTimers.current.set(
   key,
   window.setTimeout(() => clearPeek(key), 3000),
  );
 };
 const pinyinPeek =
  !display.showPinyin && analysis !== undefined
   ? { keys: peekedKeys, trigger: triggerPeek, clear: clearPeek }
   : undefined;
 const glyphModel = createReaderGlyphModel({
  segment,
  segmentId,
  graphemes,
  glyphs,
  annotations,
  analysis,
  inlinePinyin,
  showPinyin: display.showPinyin,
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
    ? analysis !== undefined && readingUnits.length > 0
     ? readingUnits.map((unit) => renderLearnerReadingUnit(glyphModel, analysis, unit))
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
