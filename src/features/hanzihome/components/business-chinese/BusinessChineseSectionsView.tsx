"use client";

import {
 Fragment,
 useEffect,
 useRef,
 type Dispatch,
 type ReactNode,
 type SetStateAction,
} from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { PictureInPicture2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Separator } from "@/components/ui/layout/separator";
import type { LessonReviewMode } from "@/features/hanzihome/components/review/LessonReviewHub";
import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import type { TranslationSegment } from "@/features/hanzihome/practice/translation-practice";
import { LessonAudioPlayer } from "@/features/hanzihome/listening/LessonAudioPlayer";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import type { ReaderDocumentModel } from "@/features/reader/model/reader-document.types";
import type { ReaderServices } from "@/features/reader/runtime/reader-services";
import { cn } from "@/lib/utils";
import { BusinessChineseReader } from "./BusinessChineseReader";
import { BusinessChineseSection } from "./BusinessChineseSection";
import {
 CompactSectionNavigation,
 DesktopSectionNavigation,
} from "./BusinessChineseSectionNavigation";
import { TextbookVocabularyPreview } from "./TextbookVocabularyPreview";
import { businessChineseVisibleBlocks } from "./business-chinese-study-utils";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";

const UniversalExerciseRunner = dynamic(
 () =>
  import("@/features/hanzihome/components/practice/UniversalExerciseRunner").then(
   (module) => module.UniversalExerciseRunner,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

type PracticeMaterials = {
 translationSegments: readonly TranslationSegment[];
 dictationEntryCount: number;
 practiceItems: readonly UniversalExerciseItem[];
};

type PracticeJumpTarget = Pick<TextbookLesson["sections"][number], "id" | "title">;

/**
 * Defers heavy below-the-fold sections in All-view so SSR stays compact, while
 * keeping the exact section `id` anchor and auto-mounting near the viewport.
 */
function DeferredLessonSection({
 section,
 revealed,
 onReveal,
 children,
}: {
 section: TextbookLesson["sections"][number];
 revealed: boolean;
 onReveal: (sectionId: string) => void;
 children: ReactNode;
}) {
 const placeholderRef = useRef<HTMLElement>(null);

 useEffect(() => {
  if (revealed) return;
  const element = placeholderRef.current;
  if (!element || typeof IntersectionObserver === "undefined") return;
  const observer = new IntersectionObserver(
   (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
     onReveal(section.id);
     observer.disconnect();
    }
   },
   { rootMargin: "900px 0px" },
  );
  observer.observe(element);
  return () => observer.disconnect();
 }, [onReveal, revealed, section.id]);

 if (revealed) return <>{children}</>;

 return (
  <section ref={placeholderRef} id={section.id} className="grid min-w-0 scroll-mt-24 gap-2 py-2">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <Typography as="h2" variant="sectionTitle" weight="black">
     {section.title}
    </Typography>
    <Button type="button" size="compact" variant="outline" onClick={() => onReveal(section.id)}>
     Mở phần này
    </Button>
   </div>
  </section>
 );
}

/** Launchers shown above the practice tab sections: in-page jumps, step-by-step runner, PiP, translation, dictation. */
function BusinessChinesePracticeToolbar({
 practiceSubheadings,
 onSelectSection,
 translationSegments,
 dictationEntryCount,
 practiceItems,
 isInteractivePracticeOpen,
 onInteractivePracticeOpenChange,
 pip,
 onOpenReviewMode,
}: PracticeMaterials & {
 practiceSubheadings: readonly PracticeJumpTarget[];
 onSelectSection: (sectionId: string) => void;
 isInteractivePracticeOpen: boolean;
 onInteractivePracticeOpenChange: Dispatch<SetStateAction<boolean>>;
 pip: BusinessChinesePipControls;
 onOpenReviewMode: (mode: LessonReviewMode) => void;
}) {
 const t = useTranslations("BusinessChinese");
 const { isPipOpen, isInAppFloatingOpen, pipMode, handleTogglePip } = pip;

 return (
  <div className="flex min-w-0 flex-wrap items-center gap-1.5 border-b border-border-subtle pb-2">
   {practiceItems.length > 0 ? (
    <Button
     type="button"
     size="toolbar"
     variant={isInteractivePracticeOpen ? "secondary" : "default"}
     wrap="normal"
     onClick={() => onInteractivePracticeOpenChange((prev) => !prev)}
    >
     <Sparkles className="size-3.5" />
     <span>
      {isInteractivePracticeOpen
       ? "Đóng chế độ từng câu"
       : `Luyện tập từng câu (${practiceItems.length} câu)`}
     </span>
    </Button>
   ) : null}
   <CompactSectionNavigation sections={practiceSubheadings} onSelect={onSelectSection} />
   {practiceItems.length > 0 ? (
    <Button
     type="button"
     size="toolbar"
     variant={(isPipOpen || isInAppFloatingOpen) && pipMode === "practice" ? "secondary" : "ghost"}
     onClick={() => handleTogglePip("practice")}
     title="Mở cửa sổ nổi PiP để luyện tập bài tập"
    >
     <PictureInPicture2 className="size-3.5" />
     <span>
      {(isPipOpen || isInAppFloatingOpen) && pipMode === "practice"
       ? "Đang mở PiP"
       : "Cửa sổ nổi (PiP)"}
     </span>
    </Button>
   ) : null}
   {translationSegments.length > 0 ? (
    <Button
     type="button"
     size="toolbar"
     variant="ghost"
     title={t("practice.translation.description")}
     onClick={() => onOpenReviewMode("translation")}
    >
     <span className="sm:hidden">{t("tabs.translation")}</span>
     <span className="hidden sm:inline">
      {t("practice.translation.open", { count: translationSegments.length })}
     </span>
    </Button>
   ) : null}
   {dictationEntryCount > 0 ? (
    <Button
     type="button"
     size="toolbar"
     variant="ghost"
     title={t("practice.dictation.description")}
     onClick={() => onOpenReviewMode("dictation")}
    >
     <span className="sm:hidden">{t("tabs.dictation")}</span>
     <span className="hidden sm:inline">
      {t("practice.dictation.open", { count: dictationEntryCount })}
     </span>
    </Button>
   ) : null}
  </div>
 );
}

/**
 * The section-document views ("all", "overview", "core", "grammar", "practice"):
 * optional desktop section navigation and the lesson sections, with text sections
 * rendered through their own reader.
 */
export function BusinessChineseSectionsView({
 lesson,
 activeView,
 onActiveViewChange,
 displayMode,
 visibleSections,
 onSelectSection,
 revealedSectionIds,
 onRevealSection,
 showDesktopSectionNavigation,
 showGrammarNavigation,
 translations,
 canonicalVocabularyTableIds,
 bookKey,
 sectionDocuments,
 textReaderDocument,
 firstSectionServices,
 otherSectionServices,
 translationSegments,
 dictationEntryCount,
 practiceItems,
 isInteractivePracticeOpen,
 onInteractivePracticeOpenChange,
 pip,
 onOpenReviewMode,
}: PracticeMaterials & {
 lesson: TextbookLesson;
 activeView: string;
 onActiveViewChange: (value: string) => void;
 onOpenReviewMode: (mode: LessonReviewMode) => void;
 displayMode: LessonDisplayMode;
 visibleSections: TextbookLesson["sections"];
 onSelectSection: (sectionId: string) => void;
 revealedSectionIds: ReadonlySet<string>;
 onRevealSection: (sectionId: string) => void;
 showDesktopSectionNavigation: boolean;
 showGrammarNavigation: boolean;
 translations: ReadonlyMap<string, string>;
 canonicalVocabularyTableIds: readonly string[];
 bookKey: string;
 sectionDocuments: ReadonlyMap<string, ReaderDocumentModel>;
 textReaderDocument: ReaderDocumentModel;
 firstSectionServices: ReaderServices;
 otherSectionServices: ReaderServices;
 isInteractivePracticeOpen: boolean;
 onInteractivePracticeOpenChange: Dispatch<SetStateAction<boolean>>;
 pip: BusinessChinesePipControls;
}) {
 const practiceSubheadings: PracticeJumpTarget[] =
  activeView === "practice"
   ? visibleSections.flatMap((section) =>
      section.category === "practice"
       ? businessChineseVisibleBlocks(section, canonicalVocabularyTableIds)
          .filter((block) => block.type === "subheading")
          .map((block) => ({ id: block.id, title: block.text }))
       : [],
     )
   : [];

 const deferBelowFoldSections = activeView === "all" && visibleSections.length >= 4;

 return (
  <div
   className={cn(
    "grid min-w-0 gap-3",
    showDesktopSectionNavigation && "2xl:grid-cols-[15rem_minmax(0,1fr)]",
   )}
  >
   {showDesktopSectionNavigation ? (
    <DesktopSectionNavigation sections={visibleSections} onSelect={onSelectSection} />
   ) : null}
   <div data-textbook-document className="grid min-w-0 gap-3">
    {lesson.vocab.length > 0 && canonicalVocabularyTableIds.length === 0 && activeView === "all" ? (
     <TextbookVocabularyPreview
      vocabulary={lesson.vocab}
      displayMode={displayMode}
      onOpenVocabulary={() => onActiveViewChange("vocab")}
     />
    ) : null}
    {activeView === "practice" &&
    (practiceSubheadings.length > 1 ||
     translationSegments.length > 0 ||
     dictationEntryCount > 0 ||
     practiceItems.length > 0) ? (
     <BusinessChinesePracticeToolbar
      practiceSubheadings={practiceSubheadings}
      onSelectSection={onSelectSection}
      translationSegments={translationSegments}
      dictationEntryCount={dictationEntryCount}
      practiceItems={practiceItems}
      isInteractivePracticeOpen={isInteractivePracticeOpen}
      onInteractivePracticeOpenChange={onInteractivePracticeOpenChange}
      pip={pip}
      onOpenReviewMode={onOpenReviewMode}
     />
    ) : null}
    {activeView === "practice" && isInteractivePracticeOpen && practiceItems.length > 0 ? (
     <UniversalExerciseRunner
      items={practiceItems}
      title={`Luyện tập bài học: ${lesson.title}`}
      onClose={() => onInteractivePracticeOpenChange(false)}
     />
    ) : null}
    {visibleSections.map((section, index) => {
     const hasCanonicalVocabTable = section.blocks.some(
      (block) => block.id === canonicalVocabularyTableIds[0],
     );
     const shouldDeferSection =
      deferBelowFoldSections &&
      index >= 2 &&
      section.category !== "text" &&
      !hasCanonicalVocabTable &&
      section.blocks.length >= 40;
     const isSectionRevealed = !shouldDeferSection || revealedSectionIds.has(section.id);

     const renderSectionBody = () => (
      <BusinessChineseSection
       section={section}
       displayMode={displayMode}
       translations={translations}
       canonicalVocabularyTableIds={canonicalVocabularyTableIds}
       deferLayout={!showGrammarNavigation}
       vocabularyPreview={
        hasCanonicalVocabTable ? (
         <TextbookVocabularyPreview
          vocabulary={lesson.vocab}
          displayMode={displayMode}
          onOpenVocabulary={activeView === "all" ? () => onActiveViewChange("vocab") : undefined}
         />
        ) : undefined
       }
      />
     );
     return (
      <Fragment key={section.id}>
       {section.category === "text" ? (
        <div className={cn("grid min-w-0 gap-2", !section.audio && "content-auto")}>
         {section.audio ? <LessonAudioPlayer audio={section.audio} /> : null}
         <BusinessChineseReader
          bookKey={bookKey}
          document={sectionDocuments.get(section.id) ?? textReaderDocument}
          services={index === 0 ? firstSectionServices : otherSectionServices}
          stickyToolbar={!section.audio}
          disableSpeech={Boolean(section.audio)}
         />
        </div>
       ) : shouldDeferSection ? (
        <DeferredLessonSection
         section={section}
         revealed={isSectionRevealed}
         onReveal={onRevealSection}
        >
         {isSectionRevealed ? renderSectionBody() : null}
        </DeferredLessonSection>
       ) : (
        renderSectionBody()
       )}
       {index < visibleSections.length - 1 ? <Separator /> : null}
      </Fragment>
     );
    })}
   </div>
  </div>
 );
}
