import { Card } from "@/components/ui/layout/card";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { Section } from "@/features/hanzihome/schemas/hanyu-lesson.types";

import { EmptySectionState, LooseItemGrid, hasRenderableValue } from "../CommonCards";
import type { LessonDisplayMode } from "../types";
import { arrayValue, asRecord, sectionEmptyReason, stringValue } from "../utils";
import { buildSummaryGroups } from "./summary-utils";
import { VocabularyComparisonCard } from "./VocabularyComparisonCard";

export function SummarySectionView({
 section,
 displayMode,
}: {
 section: Section;
 displayMode: LessonDisplayMode;
}) {
 const groups = buildSummaryGroups(section);
 const sectionRecord = asRecord(section);
 const summaryRecord = asRecord(sectionRecord.summary);
 const contentRecord = asRecord(sectionRecord.content);
 const looseItems = [
  ...arrayValue(sectionRecord, "items"),
  ...arrayValue(sectionRecord, "blocks"),
  ...arrayValue(summaryRecord, "items"),
  ...arrayValue(summaryRecord, "blocks"),
  ...arrayValue(contentRecord, "items"),
  ...arrayValue(contentRecord, "blocks"),
 ];

 const hasGroups = groups.length > 0;
 const comparisonItems = looseItems.filter(
  (item) => asRecord(item).type === "vocabulary_comparison",
 );
 const remainingLooseItems = looseItems.filter(
  (item) => asRecord(item).type !== "vocabulary_comparison",
 );
 const hasLooseItems = remainingLooseItems.some(hasRenderableValue);

 if (!hasGroups && !hasLooseItems && comparisonItems.length === 0) {
  return <EmptySectionState reason={sectionEmptyReason(section)} />;
 }

 return (
  <div className="grid gap-3">
   {groups.map((group) => (
    <Card key={group.id} variant="section" padding="md" className="grid gap-2">
     <StudyInstructionText
      variant="overline"
      tone="muted"
      weight="black"
      tracking="wide"
      transform="uppercase"
     >
      {group.title}
     </StudyInstructionText>
     <div className="grid divide-y divide-border-default/70">
      {group.items.map((item) => (
       <div key={item.id} className="grid gap-1 py-2 first:pt-0 last:pb-0">
        <StudyInstructionText tone="default" weight="black">
         {item.label}
        </StudyInstructionText>
        {item.detail && (
         <StudyInstructionText variant="caption" tone="muted" weight="semibold">
          {item.detail}
         </StudyInstructionText>
        )}
       </div>
      ))}
     </div>
    </Card>
   ))}

   {comparisonItems.map((item, index) => (
    <VocabularyComparisonCard
     key={stringValue(asRecord(item), "id") || `${section.id}-comparison-${index}`}
     value={item}
     displayMode={displayMode}
    />
   ))}

   {hasLooseItems && <LooseItemGrid items={remainingLooseItems} displayMode={displayMode} />}
  </div>
 );
}
