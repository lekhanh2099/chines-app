"use client";

import { ActionCard } from "@/components/ui/actions/action-card";
import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { useFlashcardControls } from "@/features/hanzihome/hooks/useFlashcardControls";
import type { ReviewItem } from "@/features/hanzihome/hooks/useVocabReviewSession";
import { GrammarReviewFront } from "./GrammarReviewFront";
import { StudyReviewBack } from "./StudyReviewBack";
import { VocabReviewFront } from "./VocabReviewFront";

type StudyReviewCardProps = {
 item: ReviewItem;
 revealed: boolean;
 onReveal: () => void;
 onOpenDetail: () => void;
 selectedWritingIndex: number;
 onSelectedWritingIndexChange: (index: number) => void;
 touchHandlers: ReturnType<typeof useFlashcardControls>;
};

export function StudyReviewCard({
 item,
 revealed,
 onReveal,
 onOpenDetail,
 selectedWritingIndex,
 onSelectedWritingIndexChange,
 touchHandlers,
}: StudyReviewCardProps) {
 const isGrammar = item.type === "grammar";
 const front = isGrammar ? (
  <GrammarReviewFront item={item} revealed={revealed} />
 ) : (
  <VocabReviewFront
   item={item}
   revealed={revealed}
   speakButtonClassName={revealed ? undefined : "pointer-events-auto"}
  />
 );

 if (!revealed) {
  return (
   <div className="relative grid min-h-[420px] w-full touch-pan-y select-none place-items-center text-center transition-colors duration-200 ease-out sm:min-h-[450px]">
    <ActionCard
     padding="md"
     onClick={onReveal}
     onTouchStart={touchHandlers.onTouchStart}
     onTouchEnd={touchHandlers.onTouchEnd}
     className="absolute inset-0 h-full w-full"
     aria-label="Lật thẻ để xem đáp án"
    />
    <div className="pointer-events-none relative z-10 grid w-full max-w-3xl gap-3 px-4 py-6">
     {front}
     <StudyInstructionText tone="muted" weight="bold">
      {isGrammar
       ? "Tự nhớ ý nghĩa, công thức và ví dụ trước khi mở đáp án."
       : "Bấm vào thẻ hoặc nhấn Enter / Space để lật đáp án."}
     </StudyInstructionText>
    </div>
   </div>
  );
 }

 return (
  <Card
   variant="section"
   padding="md"
   className="grid min-h-[420px] w-full touch-pan-y select-none place-items-center text-center transition-colors duration-200 ease-out sm:min-h-[450px]"
   onTouchStart={touchHandlers.onTouchStart}
   onTouchEnd={touchHandlers.onTouchEnd}
  >
   <div className="grid w-full max-w-3xl gap-3">
    {front}
    <StudyReviewBack
     item={item}
     onOpenDetail={onOpenDetail}
     selectedWritingIndex={selectedWritingIndex}
     onSelectedWritingIndexChange={onSelectedWritingIndexChange}
    />
    <div className="flex justify-end">
     <Button type="button" variant="ghost" size="toolbar" onClick={onReveal}>
      Ẩn đáp án
     </Button>
    </div>
   </div>
  </Card>
 );
}
