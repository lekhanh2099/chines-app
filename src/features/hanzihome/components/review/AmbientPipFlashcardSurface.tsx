"use client";

import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { ActionCard } from "@/components/ui/actions/action-card";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import type { usePipAutoAdvance } from "./usePipAutoAdvance";

/** Clickable flip surface: Hanzi + context sentence on the front, pinyin / meaning on the back. */
export function AmbientPipFlashcardSurface({
 currentItem,
 isFlipped,
 onToggleFlip,
 speakTracked,
}: {
 currentItem: HanziHomeVocabItem;
 isFlipped: boolean;
 onToggleFlip: () => void;
 speakTracked: ReturnType<typeof usePipAutoAdvance>["speakTracked"];
}) {
 const example = currentItem.examples[0];
 const exampleSource = example?.source_ref;

 return (
  <div className="relative flex flex-1 flex-col justify-center px-4 py-2 text-center">
   <ActionCard
    padding="none"
    onClick={onToggleFlip}
    className="absolute inset-0 h-full w-full"
    aria-label="Lật thẻ xem phiên âm hoặc nghĩa"
   />

   <div className="pointer-events-none relative z-10 grid gap-2">
    {!isFlipped ? (
     /* Front: Hanzi Hero + Context Sentence */
     <div className="grid gap-2">
      <div className="flex items-center justify-center gap-2">
       <HanziText as="h3" size="card" weight="black" tracking="normal">
        <ContextualHanzi
         text={currentItem.hanzi}
         pinyin={currentItem.pinyin}
         onSpeak={() => speakTracked(currentItem.hanzi, { rate: 1.15 })}
        />
       </HanziText>
      </div>

      {example ? (
       <div className="mx-auto flex max-w-xs items-start gap-1.5 rounded-xl border border-border-default/50 bg-bg-subtle p-2 text-left tactile:border-transparent tactile:bg-surface-muted/75 tactile:shadow-tactile-inset">
        <div className="flex-1">
         <HanziText as="p" size="inherit" weight="semibold" leading="relaxed">
          <ContextualHanzi
           text={example.zh}
           pinyin={example.pinyin}
           keyword={currentItem.hanzi}
           onSpeak={() => speakTracked(example.zh)}
          />
         </HanziText>
        </div>
       </div>
      ) : null}

      <StudyInstructionText variant="caption" tone="muted">
       Nhấn để xem phiên âm & nghĩa
      </StudyInstructionText>
     </div>
    ) : (
     /* Back: Pinyin, Hanviet, Meaning, Sentence Translation */
     <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center justify-center gap-1.5">
       <StudyInstructionText tone="accent" weight="bold">
        {currentItem.pinyin}
       </StudyInstructionText>
       {currentItem.meaning.hanviet ? (
        <>
         <StudyInstructionText tone="muted">·</StudyInstructionText>
         <StudyInstructionText tone="default" weight="bold">
          {currentItem.meaning.hanviet}
         </StudyInstructionText>
        </>
       ) : null}
      </div>

      <StudyInstructionText tone="secondary" weight="semibold">
       {getVocabDisplayMeaning(currentItem)}
      </StudyInstructionText>

      {example ? (
       <div className="mx-auto flex max-w-xs items-start gap-1.5 rounded-xl border border-border-default/50 bg-bg-subtle p-2 text-left tactile:border-transparent tactile:bg-surface-muted/75 tactile:shadow-tactile-inset">
        <div className="grid flex-1 gap-1">
         {exampleSource === "Ngữ pháp" || exampleSource === "Bài tập" ? (
          <Typography variant="bodySmall" tone="muted">
           {exampleSource}
          </Typography>
         ) : null}
         <HanziText as="p" size="inherit" weight="semibold" leading="relaxed">
          <ContextualHanzi
           text={example.zh}
           pinyin={example.pinyin}
           keyword={currentItem.hanzi}
           onSpeak={() => speakTracked(example.zh)}
          />
         </HanziText>
         {example.vi ? (
          <StudyInstructionText tone="secondary" variant="caption">
           {example.vi}
          </StudyInstructionText>
         ) : null}
        </div>
       </div>
      ) : null}

      <StudyInstructionText variant="caption" tone="muted">
       Nhấn để quay lại mặt chữ Hán
      </StudyInstructionText>
     </div>
    )}
   </div>
  </div>
 );
}
