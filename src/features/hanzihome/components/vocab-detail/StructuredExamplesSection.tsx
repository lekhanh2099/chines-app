import {
 HanziAwareText,
 HanziText,
 PinyinText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { BookOpen } from "lucide-react";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import { renderHighlightedVocabText } from "./renderHighlightedVocabText";

export function StructuredExamplesSection({
 item,
 keyword,
}: {
 item: HanziHomeVocabItem;
 keyword: string;
}) {
 return (
  <Card variant="section" padding="md" className="grid gap-3" asChild>
   <section id="vocab-examples">
    <Typography
     as="h3"
     variant="cardTitle"
     tone="default"
     weight="black"
     className="flex items-center gap-2"
    >
     <BookOpen className="h-5 w-5 text-accent-text" />
     Ví dụ
    </Typography>

    <div className="grid divide-y divide-border-default/70">
     {item.examples.map((example, index) => (
      <div key={example.id || index} className="grid gap-2 py-3 first:pt-0 last:pb-0">
       <div className="grid gap-1">
        <HanziText
         as="p"
         size="inherit"
         variant="pageTitle"
         tone="default"
         weight="black"
         leading="relaxed"
        >
         {renderHighlightedVocabText(example.zh, keyword)}
        </HanziText>
        {example.pinyin && (
         <PinyinText as="p" tone="muted" weight="bold" leading="relaxed" emphasis="italic">
          {example.pinyin}
         </PinyinText>
        )}
        <StudyInstructionText tone="secondary" weight="semibold" leading="relaxed">
         {example.vi}
        </StudyInstructionText>
       </div>

       {example.analysis_vi && (
        <HanziAwareText text={example.analysis_vi} tone="accent" leading="relaxed" />
       )}
      </div>
     ))}
    </div>
   </section>
  </Card>
 );
}
