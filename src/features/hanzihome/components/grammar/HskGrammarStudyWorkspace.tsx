"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListTree, Search } from "lucide-react";
import { useSearchParams } from "next/navigation";

import {
 SidePanel,
 SidePanelMiniItem,
 SidePanelRow,
 SidePanelSheet,
 SidePanelTrigger,
 useSidePanelSize,
} from "@/components/layout/workspace/side-panel";
import { Badge } from "@/components/ui/display/badge";
import { Card } from "@/components/ui/layout/card";
import { Input } from "@/components/ui/forms/input";
import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { StructuredGrammarContent } from "@/features/hanzihome/components/grammar/StructuredGrammarContent";
import { HskGrammarHeaderContextBridge } from "@/features/hanzihome/components/grammar/HskGrammarHeaderContextBridge";
import {
 HanziAwareText,
 HanziInlineText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { GrammarViewModel, HanziHomeLesson } from "@/features/hanzihome/types";
import { useRouter as useLocalizedRouter } from "@/i18n/navigation";

const PANEL_ID = "hsk-grammar";
const PANEL_LABEL = "Điểm ngữ pháp";

export function HskGrammarStudyWorkspace({
 levels,
 lesson,
 openedPoint,
}: {
 levels: ReadonlyArray<HanziHomeLesson>;
 lesson: HanziHomeLesson;
 openedPoint: GrammarViewModel;
}) {
 const router = useLocalizedRouter();
 const requestedPointId = useSearchParams().get("point");
 const point = lesson.grammar.find((item) => item.id === requestedPointId) ?? openedPoint;
 const [isSheetOpen, setIsSheetOpen] = useState(false);
 const { setIsMini } = useSidePanelSize(PANEL_ID);
 const contentRef = useRef<HTMLDivElement>(null);
 const [sidebarQuery, setSidebarQuery] = useState("");
 const selectedLevel = lesson.bookTitle ?? lesson.titleZh;
 const selectedPointIndex = lesson.grammar.findIndex((item) => item.id === point.id);
 const pointIndex = Math.max(1, selectedPointIndex + 1);
 const visiblePoints = useMemo(() => {
  const normalizedQuery = sidebarQuery.trim().toLocaleLowerCase("vi-VN");
  const indexedPoints = lesson.grammar.map((item, index) => ({ item, index }));
  if (!normalizedQuery) return indexedPoints;

  return indexedPoints.filter(({ item, index }) =>
   [
    String(index + 1),
    item.cleanTitle,
    item.title ?? "",
    item.titleVi ?? "",
    item.tags?.join(" ") ?? "",
   ]
    .join(" ")
    .toLocaleLowerCase("vi-VN")
    .includes(normalizedQuery),
  );
 }, [lesson.grammar, sidebarQuery]);

 useEffect(() => {
  contentRef.current?.scrollTo({ top: 0 });
 }, [point.id]);

 const navigateToLevel = (level: string) => {
  router.push(`/hsk/grammar?${new URLSearchParams({ level })}`);
 };
 // The open level already holds every point, so only the address changes. A router navigation would
 // download the whole level again.
 const navigateToPoint = useCallback(
  (pointId: string) => {
   setIsSheetOpen(false);
   const params = new URLSearchParams({ level: selectedLevel, point: pointId });
   window.history.pushState(null, "", `?${params}`);
  },
  [selectedLevel],
 );

 const toolbar = (
  <>
   <Select value={selectedLevel} onValueChange={navigateToLevel}>
    <SelectTrigger aria-label="Chọn cấp độ HSK" size="sm" width="full">
     <SelectValue />
    </SelectTrigger>
    <SelectContent align="start">
     <SelectGroup>
      {levels.map((item) => {
       const level = item.bookTitle ?? item.titleZh;
       return (
        <SelectItem key={item.id} value={level}>
         {level} · {item.grammarCount ?? 0} điểm
        </SelectItem>
       );
      })}
     </SelectGroup>
    </SelectContent>
   </Select>
   <label className="relative block">
    <span className="sr-only">Tìm điểm ngữ pháp</span>
    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
    <Input
     type="search"
     value={sidebarQuery}
     onChange={(event) => setSidebarQuery(event.target.value)}
     placeholder="Tìm điểm ngữ pháp"
     density="compact"
     adornment="start"
     autoComplete="off"
    />
   </label>
  </>
 );
 const rows =
  visiblePoints.length > 0 ? (
   <nav aria-label={PANEL_LABEL} className="grid min-w-0 gap-0.5">
    {visiblePoints.map(({ item, index }) => (
     <SidePanelRow
      key={item.id}
      leading={index + 1}
      active={item.id === point.id}
      aria-current={item.id === point.id ? "page" : undefined}
      title={item.cleanTitle}
      onClick={() => navigateToPoint(item.id)}
     >
      <HanziInlineText text={item.cleanTitle} />
     </SidePanelRow>
    ))}
   </nav>
  ) : (
   <div className="px-2.5 py-3">
    <StudyInstructionText variant="bodySmall" tone="muted">
     Không tìm thấy điểm ngữ pháp phù hợp.
    </StudyInstructionText>
   </div>
  );

 return (
  <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
   <HskGrammarHeaderContextBridge
    selectedLevel={selectedLevel}
    selectedPointId={point.id}
    points={lesson.grammar}
    onSelectPoint={navigateToPoint}
   />
   <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] xl:grid-cols-[auto_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
    <SidePanel
     panelId={PANEL_ID}
     label={PANEL_LABEL}
     count={lesson.grammar.length}
     toolbar={toolbar}
     activeKey={point.id}
     className="hidden xl:flex"
     mini={
      <>
       <SidePanelMiniItem label="Tìm điểm ngữ pháp" onClick={() => setIsMini(false)}>
        <Search />
       </SidePanelMiniItem>
       {lesson.grammar.map((item, index) => (
        <SidePanelMiniItem
         key={item.id}
         label={item.cleanTitle}
         active={item.id === point.id}
         aria-current={item.id === point.id ? "page" : undefined}
         onClick={() => navigateToPoint(item.id)}
        >
         {index + 1}
        </SidePanelMiniItem>
       ))}
      </>
     }
    >
     {rows}
    </SidePanel>

    <div className="min-w-0 px-2 py-2 sm:px-3 lg:px-5 xl:hidden">
     <SidePanelTrigger
      label={PANEL_LABEL}
      icon={<ListTree />}
      meta={`${pointIndex}/${lesson.grammar.length}`}
      onClick={() => setIsSheetOpen(true)}
     >
      {`${selectedLevel} · `}
      <HanziInlineText text={point.cleanTitle} />
     </SidePanelTrigger>
    </div>
    <SidePanelSheet
     open={isSheetOpen}
     onOpenChange={setIsSheetOpen}
     label={PANEL_LABEL}
     count={lesson.grammar.length}
     toolbar={toolbar}
     activeKey={point.id}
    >
     {rows}
    </SidePanelSheet>

    <div
     ref={contentRef}
     className="relative min-h-0 min-w-0 overflow-y-auto px-2 scrollbar-soft sm:px-3 lg:px-5 xl:pt-3"
    >
     <article className="grid min-w-0 gap-4 pb-4">
      <Card variant="section" padding="lg" className="grid gap-5">
       <header className="grid gap-3">
        <HanziAwareText
         as="h1"
         text={point.cleanTitle}
         variant="pageTitle"
         tone="default"
         weight="black"
        />
        <div className="flex flex-wrap gap-2">
         <Badge variant="default" size="sm" casing="natural">
          {point.examplesParsed.length} ví dụ
         </Badge>
        </div>
       </header>

       <StructuredGrammarContent point={point} />
      </Card>
     </article>
    </div>
   </div>
  </div>
 );
}
