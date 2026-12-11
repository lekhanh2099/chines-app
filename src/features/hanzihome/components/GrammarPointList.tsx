"use client";

import { LessonModuleSidebarItem } from "@/features/hanzihome/components/lesson-overview/LessonModuleSidebarItem";
import type { GrammarViewModel } from "@/features/hanzihome/types";

type GrammarPointListProps = {
 points: GrammarViewModel[];
 selectedPointId: string | null;
 onSelectPoint: (pointId: string) => void;
 allPointId?: string;
};

export function GrammarPointList({
 points,
 selectedPointId,
 onSelectPoint,
 allPointId,
}: GrammarPointListProps) {
 return (
  <div className="grid min-w-0 max-w-full gap-2 overflow-hidden">
   {allPointId && (
    <LessonModuleSidebarItem
     selected={selectedPointId === allPointId}
     title="Xem toàn bộ"
     subtitle={`${points.length} điểm ngữ pháp`}
     onClick={() => onSelectPoint(allPointId)}
    />
   )}

   {points.map((point) => (
    <LessonModuleSidebarItem
     key={point.id}
     selected={point.id === selectedPointId}
     title={point.cleanTitle}
     subtitle={point.core || point.structuresView[0] || "Chưa có mô tả"}
     onClick={() => onSelectPoint(point.id)}
    />
   ))}
  </div>
 );
}
