"use client";

import { LessonTextInlineEditor } from "@/features/hanzihome/components/lesson-text/LessonTextInlineEditor";

export function PracticeWorkspace({
 compact,
 selectedSectionId,
 onSelectSection,
}: {
 compact?: boolean;
 selectedSectionId: string;
 onSelectSection: (sectionId: string) => void;
}) {
 return (
  <div className="grid min-w-0">
   <LessonTextInlineEditor
    compact={compact}
    selectedSectionId={selectedSectionId}
    onSelectSection={onSelectSection}
    practiceOnly
   />
  </div>
 );
}
