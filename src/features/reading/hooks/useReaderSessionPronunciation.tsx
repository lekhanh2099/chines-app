"use client";

import { useMemo, useState } from "react";
import type { ReaderSegment } from "@/features/reader/model/reader-document.types";
import type { ReaderServices } from "@/features/reader/runtime/reader-services";
import {
 analyzeContextualPronunciation,
 formatContextualReadingPinyin,
 formatContextualSpokenPinyin,
 getContextualReadingUnits,
 type PronunciationOverride,
} from "@/lib/pronunciation/contextual-pronunciation";
import { ReaderPronunciationReviewPopover } from "@/features/reading/components/ReaderPronunciationReviewPopover";
import type { ReaderSurfacePronunciationTarget } from "@/features/reading/model/reading-interactions";

/**
 * Looks each segment up when the Reader first shows it. A lesson has hundreds of segments, and a
 * view shows only some of them.
 */
function createSessionPronunciation(
 segments: readonly ReaderSegment[],
 autoDetectPinyin: boolean,
 overridesBySegmentId: ReadonlyMap<string, readonly PronunciationOverride[]>,
) {
 const segmentsById = new Map(segments.map((segment) => [segment.id, segment]));
 const analysisBySegmentId = new Map<string, ReturnType<typeof analyzeContextualPronunciation>>();
 const isAnalyzed = (segment: ReaderSegment) =>
  segment.zh.length <= 2_000 &&
  (autoDetectPinyin || Boolean(segment.pinyin) || overridesBySegmentId.has(segment.id));
 const analysisOf = (segmentId: string) => {
  const known = analysisBySegmentId.get(segmentId);
  const segment = segmentsById.get(segmentId);
  if (known || !segment || !isAnalyzed(segment)) return known;
  const analysis = analyzeContextualPronunciation({
   text: segment.zh,
   sourcePinyin: segment.pinyin && segment.pinyin.length <= 8_000 ? segment.pinyin : null,
   overrides: overridesBySegmentId.get(segmentId) ?? [],
  });
  analysisBySegmentId.set(segmentId, analysis);
  return analysis;
 };

 return {
  segments: segments.map((segment) => {
   // Detected Pinyin replaces the one of the source; `pinyinBySegmentId` has it.
   if (autoDetectPinyin) return isAnalyzed(segment) ? { ...segment, pinyin: undefined } : segment;
   const analysis = overridesBySegmentId.has(segment.id) ? analysisOf(segment.id) : undefined;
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

// Source workspaces own session-only corrections; the Reader consumes analyses
// and callbacks, never another pronunciation context or persisted store.
export function useReaderSessionPronunciation(
 segments: readonly ReaderSegment[],
 autoDetectPinyin: boolean,
) {
 const [overridesBySegmentId, setOverridesBySegmentId] = useState<
  ReadonlyMap<string, readonly PronunciationOverride[]>
 >(() => new Map());
 const [target, setTarget] = useState<ReaderSurfacePronunciationTarget | null>(null);
 const pronunciation = useMemo(
  () => createSessionPronunciation(segments, autoDetectPinyin, overridesBySegmentId),
  [segments, autoDetectPinyin, overridesBySegmentId],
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
 const confirmed = target?.glyph.evidence.includes("manual-override") ?? false;
 const popover = target ? (
  <ReaderPronunciationReviewPopover
   target={target}
   confirmed={confirmed}
   saveScope="session"
   onClose={() => setTarget(null)}
   onSave={(input) => {
    const override: PronunciationOverride = {
     id: `local:${target.segment.id}:${input.start}:${input.end}`,
     text: input.text,
     readings: [...input.readings],
     scope: "sentence-instance",
     sentenceText: target.segment.zh,
     start: input.start,
     end: input.end,
     updatedAt: new Date().toISOString(),
    };
    setOverridesBySegmentId((current) => {
     const next = new Map(current);
     next.set(target.segment.id, [
      ...(current.get(target.segment.id) ?? []).filter(
       (item) =>
        item.scope !== "sentence-instance" || item.start !== input.start || item.end !== input.end,
      ),
      override,
     ]);
     return next;
    });
    setTarget(null);
   }}
   onReset={
    confirmed
     ? () => {
        const token = target.analysis.tokens.find(
         (item) =>
          item.type === "hanzi" && item.start <= target.glyph.start && item.end >= target.glyph.end,
        );
        const start = token?.start ?? target.glyph.start;
        const end = token?.end ?? target.glyph.end;
        setOverridesBySegmentId((current) => {
         const next = new Map(current);
         const remaining = (current.get(target.segment.id) ?? []).filter(
          (item) => item.scope !== "sentence-instance" || item.start !== start || item.end !== end,
         );
         if (remaining.length) next.set(target.segment.id, remaining);
         else next.delete(target.segment.id);
         return next;
        });
        setTarget(null);
       }
     : undefined
   }
  />
 ) : null;
 return { segments: pronunciation.segments, service, popover };
}
