"use client";

import { BookOpen } from "lucide-react";

import { IconTile } from "@/components/ui/display/icon-tile";
import {
 HanziText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { ReviewItem } from "@/features/hanzihome/hooks/useVocabReviewSession";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";

export function VocabReviewFront({
 item,
 revealed = false,
}: {
 item: Extract<ReviewItem, { type: "vocab" }>;
 revealed?: boolean;
}) {
 const example = item.source.examples.find((entry) => entry.zh)?.zh;

 if (revealed) {
  return (
   <div className="flex items-center justify-center gap-2">
    <HanziText as="h3" size="large" weight="black" tracking="normal">
     <ContextualHanzi
      text={item.prompt}
      pinyin={item.source.pinyin}
      pinyinVisible={revealed && Boolean(item.source.pinyin)}
     />
    </HanziText>
   </div>
  );
 }

 return (
  <div className="grid gap-3">
   <IconTile size="lg" tone="accent" className="mx-auto">
    <BookOpen />
   </IconTile>
   <StudyInstructionText
    variant="overline"
    tone="muted"
    weight="black"
    tracking="extraLoose"
    transform="uppercase"
   >
    Nhớ nghĩa và cách dùng
   </StudyInstructionText>
   <div className="flex items-center justify-center gap-2">
    <HanziText as="h3" size="hero" weight="black" tracking="normal">
     <ContextualHanzi
      text={item.prompt}
      pinyin={item.source.pinyin}
      pinyinVisible={revealed && Boolean(item.source.pinyin)}
     />
    </HanziText>
   </div>
   {example ? (
    <HanziText
     as="p"
     size="inherit"
     tone="default"
     weight="bold"
     leading="relaxed"
     className="mx-auto max-w-2xl rounded-xl bg-bg-subtle p-3"
    >
     <ContextualHanzi text={example} />
    </HanziText>
   ) : null}
  </div>
 );
}
