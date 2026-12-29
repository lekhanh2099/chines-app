"use client";

import { useClientSession } from "@/components/providers/QueryProvider";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import type { PlacedWord } from "@/features/hanzihome/static-json/textbook-catalog";
import { ReaderPronunciationReviewPopover } from "@/features/reading/components/ReaderPronunciationReviewPopover";
import type { ReaderSurfacePronunciationTarget } from "@/features/reading/model/reading-interactions";
import { useLearnedReadings } from "./LearnedReadingsProvider";
import { readingEditOf } from "./learned-readings";
import { wordReadingOf } from "./word-reading";

/** The content row whose word a text is. */
export type WordPlace = Pick<PlacedWord, "id" | "wordId" | "words" | "hanzi" | "pinyin">;

/** Whether the pinyin of `text` is that of the row, and can be kept with it. */
export function isWordOfPlace(place: WordPlace | undefined, text: string): place is WordPlace {
 return (
  place !== undefined && !place.words && place.hanzi === text && /^\p{Script=Han}+$/u.test(text)
 );
}

/** The popover where a learner corrects a reading. What they pick is kept in their learning state. */
export function LearnerPronunciationReview({
 target,
 word,
 onClose,
}: {
 target: ReaderSurfacePronunciationTarget;
 /** Set when the text is the word of a content row: its flashcards then read the same. */
 word?: WordPlace;
 onClose: () => void;
}) {
 const { userId } = useClientSession();
 const { isLoading, saveReading, savePlacePinyin, removeReading } = useLearningState();
 const learnedReadings = useLearnedReadings();
 const { segment, analysis, glyph } = target;
 const row = isWordOfPlace(word, segment.zh) ? word : undefined;
 const applied = learnedReadings({
  placeId: row?.id ?? segment.id,
  text: segment.zh,
  sourcePinyin: segment.pinyin,
 }).find((item) => (item.start ?? 0) <= glyph.start && (item.end ?? 0) >= glyph.end);

 return (
  <ReaderPronunciationReviewPopover
   target={target}
   confirmed={applied !== undefined}
   saveScope={userId ? "persistent" : "session"}
   onClose={onClose}
   // What is written before the learner's state is there would be lost when it arrives.
   onSave={
    isLoading
     ? undefined
     : (choice) => {
        if (row) {
         const reading = wordReadingOf(row.pinyin, analysis.glyphs, choice);
         savePlacePinyin(row.id, { wordId: row.wordId, ...reading });
        } else {
         const { key, edit } = readingEditOf({ placeId: segment.id, text: segment.zh }, choice);
         saveReading(key, edit);
        }
        onClose();
       }
   }
   onReset={
    applied
     ? () => {
        removeReading(applied.id);
        onClose();
       }
     : undefined
   }
  />
 );
}
