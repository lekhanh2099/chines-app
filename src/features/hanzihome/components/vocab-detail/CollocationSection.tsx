import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { Collocation } from "@/features/hanzihome/schemas/vocab.types";
import { VocabReadingSection } from "./VocabReadingSection";

export function CollocationSection({ collocations }: { collocations: Collocation[] }) {
 return (
  <VocabReadingSection id="vocab-collocations" title="Kết hợp thường gặp">
   <div className="grid divide-y divide-border-default/70">
    {collocations.map((collocation, index) => (
     <div key={collocation.id || index} className="grid gap-1 py-2 first:pt-0 last:pb-0">
      <StudyInstructionText tone="default" weight="black">
       {collocation.zh}
      </StudyInstructionText>
      {collocation.pinyin && (
       <StudyInstructionText tone="muted" emphasis="italic">
        {collocation.pinyin}
       </StudyInstructionText>
      )}
      {collocation.vi && <StudyInstructionText>{collocation.vi}</StudyInstructionText>}
      {collocation.pattern && (
       <StudyInstructionText tone="accent" weight="semibold">
        {collocation.pattern}
       </StudyInstructionText>
      )}
      {collocation.note_vi && (
       <StudyInstructionText tone="muted">{collocation.note_vi}</StudyInstructionText>
      )}
     </div>
    ))}
   </div>
  </VocabReadingSection>
 );
}
