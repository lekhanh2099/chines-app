"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import { scrollAppContentToElement } from "@/components/layout/scroll/app-scroll";
import { type SegmentedControlItem } from "@/components/ui/forms/segmented-control";
import { Tabs, TabsContent } from "@/components/ui/navigation/tabs";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import {
 isListeningSkillBookKey,
 type TextbookBookSummary,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { ReaderServicesContext, useReaderDisplay } from "@/features/reader/runtime/reader-context";
import { cn } from "@/lib/utils";
import { readingFocusStore } from "@/stores/shell/reading-focus-store";
import { BusinessChineseAnnotationsContext } from "./business-chinese-annotations-context";
import {
 BusinessChineseGrammarNavigationMenu,
 BusinessChineseGrammarNavigationPanel,
 BusinessChineseGrammarNavigationSummary,
 useBusinessChineseGrammarNavigation,
} from "./BusinessChineseGrammarNavigation";
import { BusinessChineseHeaderContextBridge } from "./BusinessChineseHeaderContextBridge";
import { BusinessChineseLessonHeading } from "./BusinessChineseOverviewCard";
import { type BusinessChineseReviewMode } from "./BusinessChineseReviewView";
import { useBusinessChineseVocabSearch } from "./BusinessChineseVocabView";
import { BusinessChineseDesktopTabActions } from "./BusinessChineseWorkspaceToolbar";
import { hasTextRecording } from "./BusinessChineseTextListeningBar";
import { BusinessChineseWorkspaceNavMenu } from "./BusinessChineseWorkspaceNavMenu";
import { BusinessChineseWorkspaceViews } from "./BusinessChineseWorkspaceViews";
import { LessonExerciseResultsProvider } from "./LessonExerciseResults";
import { splitWorkspaceTabs, useWorkspaceTabCapacity } from "./useWorkspaceTabOverflow";
import { TabSectionMenu } from "./BusinessChineseSectionNavigation";
import { businessChineseVisibleSections } from "./business-chinese-study-utils";

import { useBusinessChineseAnnotationServices } from "./useBusinessChineseAnnotationServices";
import {
 useBusinessChineseLessonSections,
 useBusinessChinesePracticeMaterials,
} from "./useBusinessChineseLessonContent";
import { useBusinessChineseSectionReaderServices } from "./useBusinessChineseSectionReaderServices";
import { useBusinessChinesePip } from "./useBusinessChinesePip";

// Tabs whose hover menu lists their sections (texts and extra readings, grammar points, exercises).
const SECTION_MENU_TABS = new Set(["text", "grammar", "practice"]);

const BusinessChinesePipWindows = dynamic(
 () => import("./BusinessChinesePipWindows").then((module) => module.BusinessChinesePipWindows),
 { ssr: false },
);

const NO_PENDING_SECTION = { tab: "", sectionId: "" };
// Written only in the browser while switching tabs from a hover menu.
let sectionAfterTabSwitch = NO_PENDING_SECTION;

/** Grammar/practice sections carry their id; text sections render through the reader. */
function findSectionElement(sectionId: string) {
 return (
  document.getElementById(sectionId) ??
  document.querySelector<HTMLElement>(`[data-reader-section="${CSS.escape(sectionId)}"]`)
 );
}

export function BusinessChineseStudyWorkspaceContent({
 books,
 lesson,
 activeView,
 initialReviewMode = "flashcard",
 onActiveViewChange,
 tabs,
 isLessonBookmarked,
 onToggleLessonBookmark,
 readerContent,
 readerToolbar,
 hasWideToolbar,
 bookKey,
 displayMode,
}: {
 books: TextbookBookSummary[];
 lesson: TextbookLesson;
 activeView: string;
 initialReviewMode?: BusinessChineseReviewMode;
 onActiveViewChange: (value: string) => void;
 tabs: SegmentedControlItem<string>[];
 isLessonBookmarked: boolean;
 onToggleLessonBookmark: () => void;
 readerContent: ReactNode;
 readerToolbar: ReactNode;
 hasWideToolbar: boolean;
 bookKey: string;
 displayMode: LessonDisplayMode;
}) {
 const t = useTranslations("BusinessChinese");
 const pip = useBusinessChinesePip();
 const { isPipOpen, isInAppFloatingOpen, pipMode, handleTogglePip } = pip;
 const [selectedReviewMode, setSelectedReviewMode] = useState<BusinessChineseReviewMode | null>(
  null,
 );
 const reviewMode = selectedReviewMode ?? initialReviewMode;
 const [isInteractivePracticeOpen, setIsInteractivePracticeOpen] = useState(false);
 const [revealedSectionIds, setRevealedSectionIds] = useState<ReadonlySet<string>>(() => new Set());
 const {
  isOpen: isGrammarNavigationOpen,
  setIsOpen: setIsGrammarNavigationOpen,
  triggerRef: grammarNavigationTriggerRef,
  panelRef: grammarNavigationPanelRef,
 } = useBusinessChineseGrammarNavigation();
 const vocabSearch = useBusinessChineseVocabSearch(lesson.vocab);

 const {
  textReaderDocument,
  annotationError,
  annotationsError,
  selectionPopover,
  annotationServices,
  annotationsContextValue,
  readerServicesValue,
 } = useBusinessChineseAnnotationServices(lesson);
 const { value: readerDisplay } = useReaderDisplay();
 const focusMode = useSelector(readingFocusStore, (state) => state.enabled);

 const lessonSections = useBusinessChineseLessonSections(lesson, activeView);
 const { visibleSections, contentSections } = lessonSections;
 const showGrammarNavigation = activeView === "grammar" && visibleSections.length > 0;
 const showWideGrammarNavigation = showGrammarNavigation && hasWideToolbar && !focusMode;
 const showCompactGrammarToolbar = showGrammarNavigation && !showWideGrammarNavigation;
 const showDesktopSectionNavigation =
  !showGrammarNavigation && !focusMode && visibleSections.length > 1;
 const effectiveDisplayMode: LessonDisplayMode = useMemo(
  () => ({
   ...displayMode,
   showPinyin: readerDisplay?.showPinyin ?? displayMode.showPinyin,
   showMeaning: readerDisplay?.showMeaning ?? displayMode.showMeaning,
  }),
  [displayMode, readerDisplay?.showMeaning, readerDisplay?.showPinyin],
 );
 const practice = useBusinessChinesePracticeMaterials({
  lesson,
  activeView,
  isPipActive: isPipOpen || isInAppFloatingOpen,
 });
 const revealSection = useCallback((sectionId: string) => {
  setRevealedSectionIds((prev) => {
   if (prev.has(sectionId)) return prev;
   const next = new Set(prev);
   next.add(sectionId);
   return next;
  });
 }, []);
 const selectSection = useCallback(
  (sectionId: string) => {
   revealSection(sectionId);
   scrollAppContentToElement(findSectionElement(sectionId), {
    behavior: "smooth",
    block: "start",
    allowViewport: true,
   });
  },
  [revealSection],
 );

 // A section picked from another tab's hover menu: switch tab, then scroll once
 // the navigation has landed and the section is in the DOM. The workspace
 // remounts when the URL changes, so the target is handed over at module level.
 const [pendingSection, setPendingSection] = useState(() => sectionAfterTabSwitch);
 const urlTab = useSearchParams().get("tab");
 const pendingSectionId = pendingSection.tab === urlTab ? pendingSection.sectionId : "";
 useEffect(() => {
  if (!pendingSectionId) return;
  let frames = 0;
  let frame = 0;
  const scrollWhenRendered = () => {
   const target = findSectionElement(pendingSectionId);
   frames += 1;
   if (target || frames > 120) {
    if (target) selectSection(pendingSectionId);
    sectionAfterTabSwitch = NO_PENDING_SECTION;
    setPendingSection(NO_PENDING_SECTION);
    return;
   }
   frame = window.requestAnimationFrame(scrollWhenRendered);
  };
  frame = window.requestAnimationFrame(scrollWhenRendered);
  return () => window.cancelAnimationFrame(frame);
 }, [pendingSectionId, selectSection]);
 const tabSectionMenu = (tabKey: string) => {
  if (!SECTION_MENU_TABS.has(tabKey)) return null;
  const sections = businessChineseVisibleSections(contentSections, tabKey, lesson.bookKey);
  if (sections.length < 2) return null;
  return (
   <TabSectionMenu
    sections={sections}
    onSelect={(sectionId) => {
     if (tabKey === activeView) selectSection(sectionId);
     else {
      sectionAfterTabSwitch = { tab: tabKey, sectionId };
      setPendingSection(sectionAfterTabSwitch);
      onActiveViewChange(tabKey);
     }
    }}
   />
  );
 };

 const isStandaloneTextReaderView =
  activeView === "text" && !isListeningSkillBookKey(lesson.bookKey);
 const hasListeningDock = isStandaloneTextReaderView && hasTextRecording(lesson);
 const tabCapacity = useWorkspaceTabCapacity({
  hasInlineToolbar: isStandaloneTextReaderView && !hasListeningDock,
 });
 const { visibleTabs, overflowTabs } = splitWorkspaceTabs(
  tabs,
  activeView,
  showCompactGrammarToolbar && !hasWideToolbar ? 1 : tabCapacity,
 );

 const sectionReaders = useBusinessChineseSectionReaderServices({
  textReaderDocument,
  annotationServices,
  visibleSections,
  onSelectSection: selectSection,
  focusMode,
 });

 const grammarNavigationSummary = (
  <BusinessChineseGrammarNavigationSummary
   sectionCount={visibleSections.length}
   showPipButton={practice.textbookGrammarPoints.length > 0}
   isPipActive={(isPipOpen || isInAppFloatingOpen) && pipMode === "grammar"}
   onOpenPip={() => {
    setIsGrammarNavigationOpen(false);
    void handleTogglePip("grammar");
   }}
  />
 );

 return (
  <LessonExerciseResultsProvider lessonId={lesson.id}>
   <BusinessChineseAnnotationsContext.Provider value={annotationsContextValue}>
    <ReaderServicesContext.Provider value={readerServicesValue}>
     <BusinessChineseHeaderContextBridge
      books={books}
      lesson={lesson}
      isLessonBookmarked={isLessonBookmarked}
      onToggleLessonBookmark={onToggleLessonBookmark}
     />
     <div className="hanzihome-static-page hanzihome-workspace-page min-w-0">
      <div className="hanzihome-workspace-shell flex w-full max-w-full flex-col gap-2">
       <BusinessChineseLessonHeading books={books} lesson={lesson} />
       <Tabs
        value={activeView}
        items={visibleTabs}
        onValueChange={onActiveViewChange}
        overflow={
         <BusinessChineseWorkspaceNavMenu
          tabs={overflowTabs}
          activeView={activeView}
          onActiveViewChange={onActiveViewChange}
         />
        }
        actions={
         <BusinessChineseDesktopTabActions
          readerToolbar={hasListeningDock ? null : readerToolbar}
          grammarNavigationMenu={
           showCompactGrammarToolbar ? (
            <BusinessChineseGrammarNavigationMenu
             isOpen={isGrammarNavigationOpen}
             setIsOpen={setIsGrammarNavigationOpen}
             triggerRef={grammarNavigationTriggerRef}
             summary={grammarNavigationSummary}
             sections={visibleSections}
             onSelect={selectSection}
            />
           ) : null
          }
         />
        }
        itemMenu={tabSectionMenu}
        aria-label={t("tabsLabel")}
        className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2 overflow-hidden"
       >
        <TabsContent
         value={activeView}
         className={cn(
          "min-h-0 overflow-hidden",
          hasListeningDock && "relative",
          showWideGrammarNavigation &&
           "grid grid-cols-[15rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-3",
         )}
        >
         {showWideGrammarNavigation ? (
          <BusinessChineseGrammarNavigationPanel
           panelRef={grammarNavigationPanelRef}
           summary={grammarNavigationSummary}
           sections={visibleSections}
           onSelect={selectSection}
          />
         ) : null}
         {/* The floating player is positioned against the panel, outside the text's scroll space. */}
         <div
          className={cn(
           "h-full min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain pr-1 scrollbar-soft",
           hasListeningDock ? "pb-24 scroll-pb-24" : "relative",
          )}
         >
          <BusinessChineseWorkspaceViews
           lesson={lesson}
           activeView={activeView}
           onActiveViewChange={onActiveViewChange}
           displayMode={displayMode}
           effectiveDisplayMode={effectiveDisplayMode}
           readerContent={readerContent}
           readerToolbar={readerToolbar}
           bookKey={bookKey}
           annotationError={annotationError}
           annotationsError={annotationsError}
           lessonSections={lessonSections}
           practice={practice}
           vocabSearch={vocabSearch}
           sectionReaders={sectionReaders}
           textReaderDocument={textReaderDocument}
           pip={pip}
           reviewMode={reviewMode}
           onReviewModeChange={setSelectedReviewMode}
           onSelectSection={selectSection}
           revealedSectionIds={revealedSectionIds}
           onRevealSection={revealSection}
           showDesktopSectionNavigation={showDesktopSectionNavigation}
           showGrammarNavigation={showGrammarNavigation}
           focusMode={focusMode}
           isInteractivePracticeOpen={isInteractivePracticeOpen}
           onInteractivePracticeOpenChange={setIsInteractivePracticeOpen}
          />
         </div>
        </TabsContent>
       </Tabs>
       {selectionPopover}
       {isPipOpen || isInAppFloatingOpen ? (
        <BusinessChinesePipWindows
         pip={pip}
         lessonTitle={lesson.title}
         vocabItems={practice.reviewLesson.vocab}
         sentenceDictationItems={practice.sentenceDictationItems}
         grammarItems={practice.textbookGrammarPoints}
         practiceItems={practice.universalTextbookPracticeItems}
        />
       ) : null}
      </div>
     </div>
    </ReaderServicesContext.Provider>
   </BusinessChineseAnnotationsContext.Provider>
  </LessonExerciseResultsProvider>
 );
}
