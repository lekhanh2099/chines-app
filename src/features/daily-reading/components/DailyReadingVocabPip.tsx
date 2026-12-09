"use client";

import { createPortal } from "react-dom";

import { UniversalAmbientPip } from "@/features/hanzihome/components/review/UniversalAmbientPip";
import {
 buildExercisesFromVocabItems,
 customVocabListToHanziHomeVocabItems,
 dictationSourcesToPipItems,
} from "@/features/hanzihome/components/review/vocab-hub-custom";
import { formatContextualReadingPinyin } from "@/features/hanzihome/pronunciation/contextual-pronunciation";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import type { DailyReading } from "@/features/daily-reading/model/daily-reading.schemas";
import {
 analyzeDailyReadingText,
 dailyReadingDictationSources,
 type DailyReadingVocabularyItem,
} from "@/features/daily-reading/components/daily-reading-library-utils";
import type { useDailyReadingPip } from "@/features/daily-reading/hooks/useDailyReadingPip";

export function buildDailyReadingPipVocabItems(
 reading: DailyReading,
 vocabItems: readonly DailyReadingVocabularyItem[],
): HanziHomeVocabItem[] {
 return customVocabListToHanziHomeVocabItems(
  vocabItems.map((item) => {
   const itemPronunciation = analyzeDailyReadingText(item.hanzi);
   return {
    id: item.id,
    hanzi: item.hanzi,
    pinyin: itemPronunciation ? formatContextualReadingPinyin(itemPronunciation) : "",
    meaning: item.meaningVi,
    pos: item.categoryVi,
    note: item.meaningInContextVi,
    createdAt: reading.capturedAt,
   };
  }),
 );
}

type DailyReadingVocabPipProps = {
 reading: DailyReading;
 vocabItems: readonly DailyReadingVocabularyItem[];
 sentenceDictationItems?: readonly HanziHomeVocabItem[];
 pip: ReturnType<typeof useDailyReadingPip>;
};

/** Renders the vocabulary & sentence dictation PiP in the Document PiP window or in-app fallback. */
export function DailyReadingVocabPip({
 reading,
 vocabItems,
 sentenceDictationItems,
 pip,
}: DailyReadingVocabPipProps) {
 const pipVocabItems = buildDailyReadingPipVocabItems(reading, vocabItems);
 const pipSentenceDictationItems =
  sentenceDictationItems ?? dictationSourcesToPipItems(dailyReadingDictationSources(reading));
 const pipPracticeItems = buildExercisesFromVocabItems(pipVocabItems);
 return (
  <>
   {pip.isPipOpen && pip.pipWindow
    ? createPortal(
       <UniversalAmbientPip
        key={pip.pipMode}
        initialMode={pip.pipMode}
        lessonTitle={reading.article.titleZh}
        vocabItems={pipVocabItems}
        sentenceDictationItems={pipSentenceDictationItems}
        practiceItems={pipPracticeItems}
        onClose={pip.closePip}
        portalContainer={pip.pipWindow.document.body}
       />,
       pip.pipWindow.document.body,
      )
    : null}
   {pip.isInAppFloatingOpen ? (
    <UniversalAmbientPip
     key={pip.pipMode}
     initialMode={pip.pipMode}
     lessonTitle={reading.article.titleZh}
     vocabItems={pipVocabItems}
     sentenceDictationItems={pipSentenceDictationItems}
     practiceItems={pipPracticeItems}
     onClose={() => pip.setIsInAppFloatingOpen(false)}
     isFloatingInApp
    />
   ) : null}
  </>
 );
}
