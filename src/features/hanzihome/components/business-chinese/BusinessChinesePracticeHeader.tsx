"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, PictureInPicture2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { restoreUniversalAnswer } from "@/features/hanzihome/components/practice/universal-exercise-adapter";
import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";
import type { LessonReviewMode } from "@/features/hanzihome/components/review/LessonReviewHub";
import { previousAnswersStore } from "@/features/hanzihome/practice/saved-answers/previous-answers-store";
import { tallySavedAnswers } from "@/features/hanzihome/practice/saved-answers/saved-answers";
import { SavedAnswersStrip } from "@/features/hanzihome/practice/saved-answers/SavedAnswersStrip";
import type { TranslationSegment } from "@/features/hanzihome/practice/translation-practice";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { cn } from "@/lib/utils";
import { CompactSectionNavigation } from "./BusinessChineseSectionNavigation";
import { extractPracticeAnswerGroups } from "./BusinessChinesePracticeAnswerKey";
import { useLessonExerciseResults } from "./LessonExerciseResults";
import { businessChineseVisibleBlocks } from "./business-chinese-study-utils";
import { answerableExerciseIds } from "./textbook-exercises";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";

const UniversalExerciseRunner = dynamic(
 () =>
  import("@/features/hanzihome/components/practice/UniversalExerciseRunner").then(
   (module) => module.UniversalExerciseRunner,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

export type PracticeMaterials = {
 translationSegments: readonly TranslationSegment[];
 dictationEntryCount: number;
 practiceItems: readonly UniversalExerciseItem[];
};

/** The exercises of the open step-by-step practice; empty while it is closed. */
export type OpenedPractice = {
 openedItems: readonly UniversalExerciseItem[];
 onOpenItems: (items: readonly UniversalExerciseItem[]) => void;
};

type PracticeHeaderProps = PracticeMaterials &
 OpenedPractice & {
  lesson: TextbookLesson;
  /** The sections on the screen. */
  sections: TextbookLesson["sections"];
  canonicalVocabularyTableIds: readonly string[];
  onSelectSection: (sectionId: string) => void;
  pip: BusinessChinesePipControls;
  onOpenReviewMode: (mode: LessonReviewMode) => void;
  isAnswersOnly?: boolean;
  onToggleAnswersOnly?: () => void;
 };

/** Launchers above the exercises: in-page jumps, step-by-step practice, answers-only, PiP, translation, dictation. */
function PracticeToolbar({
 practiceSubheadings,
 hasAnswerKey,
 isAnswersOnly = false,
 onToggleAnswersOnly,
 onSelectSection,
 translationSegments,
 dictationEntryCount,
 practiceItems,
 openedItems,
 onOpenItems,
 pip,
 onOpenReviewMode,
 className,
}: Omit<PracticeHeaderProps, "lesson" | "sections" | "canonicalVocabularyTableIds"> & {
 practiceSubheadings: readonly Pick<TextbookLesson["sections"][number], "id" | "title">[];
 hasAnswerKey: boolean;
 className?: string;
}) {
 const t = useTranslations("BusinessChinese");
 const { isPipOpen, isInAppFloatingOpen, pipMode, handleTogglePip } = pip;
 const isStepByStepOpen = openedItems.length > 0;

 return (
  <div className={cn("flex min-w-0 flex-wrap items-center gap-1.5", className)}>
   {practiceItems.length > 0 ? (
    <Button
     type="button"
     size="toolbar"
     variant={isStepByStepOpen ? "secondary" : "default"}
     wrap="normal"
     onClick={() => onOpenItems(isStepByStepOpen ? [] : practiceItems)}
    >
     <Sparkles className="size-3.5" />
     <span>
      {isStepByStepOpen
       ? "Đóng chế độ từng câu"
       : `Luyện tập từng câu (${practiceItems.length} câu)`}
     </span>
    </Button>
   ) : null}
   <CompactSectionNavigation sections={practiceSubheadings} onSelect={onSelectSection} />
   {hasAnswerKey && onToggleAnswersOnly ? (
    <Button
     type="button"
     size="toolbar"
     variant={isAnswersOnly ? "active" : "outline"}
     aria-pressed={isAnswersOnly}
     onClick={onToggleAnswersOnly}
     title={
      isAnswersOnly ? "Quay lại danh sách câu hỏi bài tập" : "Ẩn câu hỏi, chỉ xem toàn bộ đáp án"
     }
    >
     {isAnswersOnly ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
     <span>{isAnswersOnly ? "Hiện lại câu hỏi" : "Xem toàn bộ đáp án"}</span>
    </Button>
   ) : null}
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
 * What stands above the exercises of a lesson: launchers, the learner's progress and, once opened,
 * the step-by-step practice.
 */
export function BusinessChinesePracticeHeader({
 lesson,
 sections,
 canonicalVocabularyTableIds,
 ...toolbar
}: PracticeHeaderProps) {
 const { translationSegments, dictationEntryCount, practiceItems, onSelectSection } = toolbar;
 const { openedItems, onOpenItems } = toolbar;
 const t = useTranslations("SavedAnswers");
 const { status, answers, waitingCount, record } = useLessonExerciseResults();
 const { isShown, round } = useSelector(previousAnswersStore, (state) => state);
 const answerGroups = useMemo(
  () => extractPracticeAnswerGroups(sections, canonicalVocabularyTableIds),
  [canonicalVocabularyTableIds, sections],
 );
 const hasAnswerKey = answerGroups.length > 0;
 const practiceSubheadings = toolbar.isAnswersOnly
  ? answerGroups.map((group) => ({ id: group.id, title: group.title }))
  : sections.flatMap((section) =>
     section.category === "practice"
      ? businessChineseVisibleBlocks(section, canonicalVocabularyTableIds)
         .filter((block) => block.type === "subheading")
         .map((block) => ({ id: block.id, title: block.text }))
      : [],
    );
 const undoneItems = useMemo(
  () => practiceItems.filter(({ id }) => !answers.has(id)),
  [answers, practiceItems],
 );
 const previousAnswers = useMemo(() => {
  const texts = new Map<string, string>();
  for (const item of isShown ? openedItems : []) {
   const saved = answers.get(item.id);
   if (saved) texts.set(item.id, restoreUniversalAnswer(item, saved.answer.text));
  }
  return texts;
 }, [answers, isShown, openedItems]);
 const tally = tallySavedAnswers(
  practiceItems.map(({ id }) => id),
  answers,
 );
 const showsProgress = practiceItems.length > 0 && status !== "hidden";

 if (
  practiceSubheadings.length <= 1 &&
  !hasAnswerKey &&
  translationSegments.length === 0 &&
  dictationEntryCount === 0 &&
  practiceItems.length === 0
 ) {
  return null;
 }

 const continuePractice = () => {
  const answerableIds = answerableExerciseIds(sections, canonicalVocabularyTableIds);
  const nextOnPage = undoneItems.find(({ id }) => answerableIds.has(id));
  // The rest has no answer field on the page, so it is done step by step.
  if (nextOnPage && openedItems.length === 0) onSelectSection(nextOnPage.id);
  else onOpenItems(undoneItems);
 };

 return (
  <>
   <PracticeToolbar
    {...toolbar}
    practiceSubheadings={practiceSubheadings}
    hasAnswerKey={hasAnswerKey}
    className={showsProgress ? undefined : "border-b border-border-subtle pb-2"}
   />
   {showsProgress ? (
    <SavedAnswersStrip
     status={status}
     tally={tally}
     total={practiceItems.length}
     waitingCount={waitingCount}
    >
     {tally.done > 0 && undoneItems.length > 0 ? (
      <Button type="button" variant="cardAction" onClick={continuePractice}>
       {t("continue")}
      </Button>
     ) : null}
    </SavedAnswersStrip>
   ) : null}
   {openedItems.length > 0 ? (
    <UniversalExerciseRunner
     // Moving the switch starts the practice again, with or without the earlier answers.
     key={round}
     items={openedItems}
     title={`Luyện tập bài học: ${lesson.title}`}
     onClose={() => onOpenItems([])}
     previousAnswers={previousAnswers}
     onAnswer={(item, answer, scorePercent) => record(item.id, answer, scorePercent)}
    />
   ) : null}
  </>
 );
}
