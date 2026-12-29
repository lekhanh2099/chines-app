"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Separator } from "@/components/ui/layout/separator";
import type { LessonReviewMode } from "@/features/hanzihome/components/review/LessonReviewHub";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { LessonAudioPlayer } from "@/features/hanzihome/listening/LessonAudioPlayer";
import {
 isListeningSkillBookKey,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import {
 GlyphBudgetProvider,
 splitGlyphBudget,
 useGlyphBudget,
 WaitingBlocks,
} from "@/features/reader/components/glyph-budget";
import type { ReaderDocumentModel } from "@/features/reader/model/reader-document.types";
import type { ReaderServices } from "@/features/reader/runtime/reader-services";
import { cn } from "@/lib/utils";
import {
 BusinessChinesePracticeHeader,
 type OpenedPractice,
 type PracticeMaterials,
} from "./BusinessChinesePracticeHeader";
import { BusinessChinesePracticeAnswerKey } from "./BusinessChinesePracticeAnswerKey";
import { BusinessChineseReader } from "./BusinessChineseReader";
import { BusinessChineseSection } from "./BusinessChineseSection";
import { LessonExercisesStrip } from "./LessonExercisesStrip";
import { TextbookVocabularyPreview } from "./TextbookVocabularyPreview";
import { businessChineseSectionText } from "./business-chinese-glyph-budget";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";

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

/**
 * The section-document views ("all", "overview", "core", "grammar", "practice"):
 * the lesson sections, with text sections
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
 openedItems,
 onOpenItems,
 pip,
 onOpenReviewMode,
}: PracticeMaterials &
 OpenedPractice & {
  lesson: TextbookLesson;
  activeView: string;
  onActiveViewChange: (value: string) => void;
  onOpenReviewMode: (mode: LessonReviewMode) => void;
  displayMode: LessonDisplayMode;
  visibleSections: TextbookLesson["sections"];
  onSelectSection: (sectionId: string) => void;
  revealedSectionIds: ReadonlySet<string>;
  onRevealSection: (sectionId: string) => void;
  showGrammarNavigation: boolean;
  translations: ReadonlyMap<string, string>;
  canonicalVocabularyTableIds: readonly string[];
  bookKey: string;
  sectionDocuments: ReadonlyMap<string, ReaderDocumentModel>;
  textReaderDocument: ReaderDocumentModel;
  firstSectionServices: ReaderServices;
  otherSectionServices: ReaderServices;
  pip: BusinessChinesePipControls;
 }) {
 const [answersOnlyLessonId, setAnswersOnlyLessonId] = useState<string | null>(null);
 const isAnswersOnly = activeView === "practice" && answersOnlyLessonId === lesson.id;
 const deferBelowFoldSections = activeView === "all" && visibleSections.length >= 4;
 const sectionBudgets = splitGlyphBudget(
  useGlyphBudget(),
  visibleSections.map((section) =>
   businessChineseSectionText(section, canonicalVocabularyTableIds),
  ),
 );

 return (
  <div data-textbook-document className="grid min-w-0 gap-3">
   {lesson.vocab.length > 0 && canonicalVocabularyTableIds.length === 0 && activeView === "all" ? (
    <TextbookVocabularyPreview
     vocabulary={lesson.vocab}
     displayMode={displayMode}
     onOpenVocabulary={() => onActiveViewChange("vocab")}
    />
   ) : null}
   {activeView === "practice" ? (
    <BusinessChinesePracticeHeader
     lesson={lesson}
     sections={visibleSections}
     canonicalVocabularyTableIds={canonicalVocabularyTableIds}
     onSelectSection={onSelectSection}
     translationSegments={translationSegments}
     dictationEntryCount={dictationEntryCount}
     practiceItems={practiceItems}
     openedItems={openedItems}
     onOpenItems={(items) => {
      if (items.length > 0) setAnswersOnlyLessonId(null);
      onOpenItems(items);
     }}
     pip={pip}
     onOpenReviewMode={onOpenReviewMode}
     isAnswersOnly={isAnswersOnly}
     onToggleAnswersOnly={() => {
      if (!isAnswersOnly) {
       onOpenItems([]);
       setAnswersOnlyLessonId(lesson.id);
      } else {
       setAnswersOnlyLessonId(null);
      }
     }}
    />
   ) : null}
   {isListeningSkillBookKey(lesson.bookKey) && !isAnswersOnly ? (
    <LessonExercisesStrip
     sections={visibleSections}
     canonicalVocabularyTableIds={canonicalVocabularyTableIds}
     onSelectSection={onSelectSection}
    />
   ) : null}
   {isAnswersOnly ? (
    <BusinessChinesePracticeAnswerKey
     sections={visibleSections}
     displayMode={displayMode}
     canonicalVocabularyTableIds={canonicalVocabularyTableIds}
    />
   ) : (
    visibleSections.map((section, index) => {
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
      <GlyphBudgetProvider key={section.id} value={sectionBudgets[index] ?? 0}>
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
         {isSectionRevealed ? <WaitingBlocks>{renderSectionBody()}</WaitingBlocks> : null}
        </DeferredLessonSection>
       ) : (
        renderSectionBody()
       )}
       {index < visibleSections.length - 1 ? <Separator /> : null}
      </GlyphBudgetProvider>
     );
    })
   )}
  </div>
 );
}
