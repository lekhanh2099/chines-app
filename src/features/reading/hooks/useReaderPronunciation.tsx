"use client";

import { useMemo, useState } from "react";
import type { ReaderSegment } from "@/features/reader/model/reader-document.types";
import type { ReaderServices } from "@/features/reader/runtime/reader-services";
import {
 analyzeContextualPronunciation,
 formatContextualReadingPinyin,
 formatContextualSpokenPinyin,
 getContextualReadingUnits,
} from "@/lib/pronunciation/contextual-pronunciation";
import { LearnerPronunciationReview } from "@/features/hanzihome/pronunciation/LearnerPronunciationReview";
import { useLearnedReadings } from "@/features/hanzihome/pronunciation/LearnedReadingsProvider";
import type { LearnedReadings } from "@/features/hanzihome/pronunciation/learned-readings";
import type { ReaderSurfacePronunciationTarget } from "@/features/reading/model/reading-interactions";

/**
 * Looks each segment up when the Reader first shows it. A lesson has hundreds of segments, and a
 * view shows only some of them.
 */
function createReaderPronunciation(
 segments: readonly ReaderSegment[],
 autoDetectPinyin: boolean,
 learnedReadings: LearnedReadings,
) {
 const segmentsById = new Map(segments.map((segment) => [segment.id, segment]));
 const analysisBySegmentId = new Map<string, ReturnType<typeof analyzeContextualPronunciation>>();
 const overridesOf = ({ id, zh, pinyin }: ReaderSegment) =>
  learnedReadings({ placeId: id, text: zh, sourcePinyin: pinyin });
 const isAnalyzed = (segment: ReaderSegment) =>
  segment.zh.length <= 2_000 &&
  (autoDetectPinyin || Boolean(segment.pinyin) || overridesOf(segment).length > 0);
 const analysisOf = (segmentId: string) => {
  const known = analysisBySegmentId.get(segmentId);
  const segment = segmentsById.get(segmentId);
  if (known || !segment || !isAnalyzed(segment)) return known;
  const analysis = analyzeContextualPronunciation({
   text: segment.zh,
   sourcePinyin: segment.pinyin && segment.pinyin.length <= 8_000 ? segment.pinyin : null,
   overrides: overridesOf(segment),
  });
  analysisBySegmentId.set(segmentId, analysis);
  return analysis;
 };

 return {
  segments: segments.map((segment) => {
   // Detected Pinyin replaces the one of the source; `pinyinBySegmentId` has it.
   if (autoDetectPinyin) return isAnalyzed(segment) ? { ...segment, pinyin: undefined } : segment;
   const analysis = overridesOf(segment).length > 0 ? analysisOf(segment.id) : undefined;
   return analysis?.glyphs.some((glyph) => glyph.evidence.includes("manual-override"))
    ? { ...segment, pinyin: formatContextualSpokenPinyin(analysis) }
    : segment;
  }),
  analyses: { get: analysisOf },
  readingUnitsBySegmentId: {
   get: (segmentId: string) => {
    const analysis = autoDetectPinyin ? analysisOf(segmentId) : undefined;
    return analysis && getContextualReadingUnits(analysis);
   },
  },
  pinyinBySegmentId: autoDetectPinyin
   ? {
      get: (segmentId: string) => {
       const analysis = analysisOf(segmentId);
       return analysis && formatContextualReadingPinyin(analysis);
      },
     }
   : undefined,
 };
}

/** The pinyin of a document as the learner corrected it, and the popover to correct more of it. */
export function useReaderPronunciation(
 segments: readonly ReaderSegment[],
 autoDetectPinyin: boolean,
) {
 const learnedReadings = useLearnedReadings();
 const [target, setTarget] = useState<ReaderSurfacePronunciationTarget | null>(null);
 const pronunciation = useMemo(
  () => createReaderPronunciation(segments, autoDetectPinyin, learnedReadings),
  [segments, autoDetectPinyin, learnedReadings],
 );
 const service = useMemo<ReaderServices["pronunciationReview"]>(
  () => ({
   analyses: pronunciation.analyses,
   readingUnitsBySegmentId: pronunciation.readingUnitsBySegmentId,
   pinyinBySegmentId: pronunciation.pinyinBySegmentId,
   onInspect: (input) => {
    const index = segments.findIndex((segment) => segment.id === input.segmentId);
    const segment = segments[index];
    if (segment)
     setTarget({ segment, index, analysis: input.analysis, glyph: input.glyph, rect: input.rect });
   },
  }),
  [pronunciation, segments],
 );
 const popover = target ? (
  <LearnerPronunciationReview target={target} onClose={() => setTarget(null)} />
 ) : null;
 return { segments: pronunciation.segments, service, popover };
}
