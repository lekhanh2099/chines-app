"use client";

import { useId, useState } from "react";
import { ChevronDown, FolderPlus, PictureInPicture2, RotateCw, Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Checkbox } from "@/components/ui/forms/checkbox";
import { Input } from "@/components/ui/forms/input";
import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Card } from "@/components/ui/layout/card";
import { HanziAwareText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { cn } from "@/lib/utils";
import { ItVocabScopeSelect } from "./UnifiedVocabStudyHubScopeSelects";
import { VocabHubSourceSelect } from "./UnifiedVocabStudyHubSourceSelect";
import type { useVocabStudyHubDeck } from "./useVocabStudyHubDeck";
import type { BookmarkedTextbookGroup } from "./vocab-hub-adapter";
import { stripLessonNumberPrefix } from "./vocab-hub-model";

type VocabStudyHubDeck = ReturnType<typeof useVocabStudyHubDeck>;

const ALL_BOOKS = "all";

/**
 * The "Chọn bài" column: source, textbook and lesson checkboxes (or the source's own scope
 * picker), the selected summary with "Bỏ chọn", and the PiP launcher. Below `lg` it collapses
 * behind a summary toggle so the word grid stays first on a phone.
 */
export function UnifiedVocabStudyHubLessonPicker({
 deck,
 selectionTitle,
 selectedWordCount,
 isVaultDrawerOpen,
 onToggleVaultDrawer,
 isPipActive,
 canLaunchPip,
 onLaunchPip,
}: {
 deck: VocabStudyHubDeck;
 selectionTitle: string;
 selectedWordCount: number;
 isVaultDrawerOpen: boolean;
 onToggleVaultDrawer: () => void;
 isPipActive: boolean;
 canLaunchPip: boolean;
 onLaunchPip: () => void;
}) {
 const t = useTranslations("BusinessChinese.vocabHub.workspace");
 const panelId = useId();
 const [isPanelOpen, setIsPanelOpen] = useState(false);
 const { sourceMode, selectedBookmarkedLessons } = deck;
 const { anyLesson } = deck;
 const tAny = useTranslations("BusinessChinese.vocabHub.anyLesson");
 const isBookmarked = sourceMode === "bookmarked-lessons";
 const isLibrary = sourceMode === "lessons";
 // Lesson-based sources count the checked lessons; the others only count words.
 const checkedLessonCount = isBookmarked
  ? selectedBookmarkedLessons.length
  : isLibrary
    ? anyLesson.checkedLessonIds.length
    : 0;
 const clearCheckedLessons = () => {
  if (isBookmarked) {
   deck.setBookmarkedLessonsChecked(
    selectedBookmarkedLessons.map((lesson) => lesson.id),
    false,
   );
  }
  if (isLibrary) anyLesson.setLessonsChecked(anyLesson.checkedLessonIds, false);
 };

 return (
  <Card
   variant="section"
   padding="md"
   className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-0 lg:self-start"
  >
   <Button
    type="button"
    variant="outline"
    size="toolbar"
    className="w-full justify-between lg:hidden"
    aria-expanded={isPanelOpen}
    aria-controls={panelId}
    onClick={() => setIsPanelOpen((open) => !open)}
   >
    <span className="min-w-0 truncate">
     {isBookmarked
      ? `${selectionTitle} · ${t("pickerMeta", {
         lessons: selectedBookmarkedLessons.length,
         words: selectedWordCount,
        })}`
      : `${selectionTitle} · ${t("wordCount", { count: selectedWordCount })}`}
    </span>
    <span className="flex shrink-0 items-center gap-1">
     {t("pickerToggle")}
     <ChevronDown className={cn("transition-transform", isPanelOpen && "rotate-180")} />
    </span>
   </Button>

   <div
    id={panelId}
    className={cn("min-w-0 flex-col gap-3 lg:flex", isPanelOpen ? "flex" : "hidden")}
   >
    <div className="flex items-baseline justify-between gap-2">
     <Typography as="h2" variant="cardTitle">
      {t("pickerTitle")}
     </Typography>
     {isBookmarked ? (
      <Typography as="span" variant="bodySmall" tone="muted" className="tabular-nums">
       {t("pickerMeta", {
        lessons: deck.totalBookmarkedLessons,
        words: deck.allBookmarkedVocabCount,
       })}
      </Typography>
     ) : null}
    </div>

    <VocabHubSourceSelect deck={deck} className="w-full" />

    {isBookmarked ? (
     <LessonChecklist
      groups={deck.bookmarkedGroups}
      selectedIds={new Set(selectedBookmarkedLessons.map((lesson) => lesson.id))}
      onCheckedChange={deck.setBookmarkedLessonsChecked}
      emptyText={t("noBookmarks")}
      startWithFirstBook={false}
     />
    ) : null}

    {sourceMode === "it-quick" ? (
     <ItVocabScopeSelect
      itCorpus={deck.itCorpus}
      itSelection={deck.itSelection}
      setItSelection={deck.setItSelection}
     />
    ) : null}

    {isLibrary ? (
     <LessonChecklist
      groups={anyLesson.textbookGroups}
      selectedIds={new Set(anyLesson.checkedLessonIds)}
      onCheckedChange={anyLesson.setLessonsChecked}
      emptyText={anyLesson.isSummaryLoading ? tAny("summariesLoading") : tAny("summariesError")}
      startWithFirstBook
     />
    ) : null}
    {isLibrary && anyLesson.canRetry ? (
     <Button type="button" size="compact" variant="outline" onClick={anyLesson.retry}>
      <RotateCw />
      <span>{tAny("retry")}</span>
     </Button>
    ) : null}

    {sourceMode === "custom-vault" ? (
     <Button
      type="button"
      size="toolbar"
      variant={isVaultDrawerOpen ? "active" : "outline"}
      aria-expanded={isVaultDrawerOpen}
      onClick={onToggleVaultDrawer}
     >
      <FolderPlus />
      <span>
       {isVaultDrawerOpen
        ? t("vaultHide")
        : t("vaultManage", { count: deck.customVocabItems.length })}
      </span>
     </Button>
    ) : null}

    <div className="grid gap-2 border-t border-border-default pt-3">
     <div className="flex items-center justify-between gap-2">
      <Typography as="p" variant="label" className="tabular-nums">
       {isBookmarked || isLibrary
        ? t("selectedSummary", {
           lessons: checkedLessonCount,
           words: isLibrary ? anyLesson.checkedVocabCount : selectedWordCount,
          })
        : t("summaryWords", { count: selectedWordCount })}
      </Typography>
      {checkedLessonCount > 0 ? (
       <Button type="button" variant="ghost" size="compact" onClick={clearCheckedLessons}>
        {t("clearSelection")}
       </Button>
      ) : null}
     </div>
     <Button
      type="button"
      size="touch"
      variant={isPipActive ? "active" : "default"}
      disabled={!canLaunchPip}
      onClick={onLaunchPip}
     >
      <PictureInPicture2 />
      <span>{isPipActive ? t("learningInPip") : t("learnInPip")}</span>
     </Button>
    </div>
   </div>
  </Card>
 );
}

/**
 * Textbook filter, lesson search, "Chọn tất cả" and one checkbox per lesson. Serves both the
 * bookmarked lessons and the whole textbook library.
 */
function LessonChecklist({
 groups,
 selectedIds,
 onCheckedChange,
 emptyText,
 startWithFirstBook,
}: {
 groups: readonly BookmarkedTextbookGroup[];
 selectedIds: ReadonlySet<string>;
 onCheckedChange: (lessonIds: readonly string[], checked: boolean) => void;
 emptyText: string;
 /** The library has many books, so it opens on the first one instead of all of them. */
 startWithFirstBook: boolean;
}) {
 const t = useTranslations("BusinessChinese.vocabHub.workspace");
 const [pickedBookKey, setBookKey] = useState<string>("");
 const [query, setQuery] = useState("");

 if (groups.length === 0) {
  return (
   <Typography as="p" variant="bodySmall" tone="muted">
    {emptyText}
   </Typography>
  );
 }

 const bookKey =
  pickedBookKey || (startWithFirstBook ? (groups[0]?.bookKey ?? ALL_BOOKS) : ALL_BOOKS);
 const normalizedQuery = query.trim().toLocaleLowerCase("vi");
 const visibleGroups = groups
  .filter((group) => bookKey === ALL_BOOKS || group.bookKey === bookKey)
  .map((group) => ({
   ...group,
   lessons: group.lessons.filter(
    (lesson) =>
     !normalizedQuery ||
     t("lessonNumber", { number: lesson.number })
      .toLocaleLowerCase("vi")
      .includes(normalizedQuery) ||
     lesson.title.toLocaleLowerCase("vi").includes(normalizedQuery),
   ),
  }))
  .filter((group) => group.lessons.length > 0);
 const visibleLessons = visibleGroups.flatMap((group) => group.lessons);
 const visibleLessonIds = visibleLessons.map((lesson) => lesson.id);
 const checkedVisibleCount = visibleLessonIds.filter((id) => selectedIds.has(id)).length;
 const allVisibleChecked =
  checkedVisibleCount > 0 && checkedVisibleCount === visibleLessonIds.length;
 const showBookHeadings = visibleGroups.length > 1;

 return (
  <div className="grid min-w-0 gap-2">
   {groups.length > 1 ? (
    <Select value={bookKey} onValueChange={setBookKey}>
     <SelectTrigger aria-label={t("bookSelect")} className="w-full min-w-0">
      <SelectValue />
     </SelectTrigger>
     <SelectContent align="start">
      <SelectGroup>
       <SelectItem value={ALL_BOOKS}>{t("allBooks")}</SelectItem>
       {groups.map((group) => (
        <SelectItem key={group.bookKey} value={group.bookKey}>
         {`${group.bookLabel} (${t("lessonCount", { count: group.lessons.length })})`}
        </SelectItem>
       ))}
      </SelectGroup>
     </SelectContent>
    </Select>
   ) : (
    <Typography as="p" variant="label">
     {groups[0]?.bookLabel}
    </Typography>
   )}

   <label className="relative flex min-w-0">
    <span className="sr-only">{t("lessonSearch")}</span>
    <Input
     type="search"
     density="compact"
     adornment="start"
     value={query}
     onChange={(event) => setQuery(event.target.value)}
     placeholder={t("lessonSearch")}
     autoComplete="off"
     className="flex-1"
    />
    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
   </label>

   <label className="flex min-w-0 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5">
    <Checkbox
     checked={allVisibleChecked}
     onCheckedChange={(checked) => onCheckedChange(visibleLessonIds, checked === true)}
    />
    <Typography as="span" variant="bodySmall" className="flex-1">
     {t("selectAll")}
    </Typography>
    <Typography as="span" variant="bodySmall" tone="muted" className="tabular-nums">
     {t("lessonCount", { count: visibleLessons.length })}
    </Typography>
   </label>

   <div
    role="group"
    aria-label={t("lessonListAria")}
    className="grid max-h-[min(56vh,30rem)] min-w-0 gap-2 overflow-y-auto pr-1 scrollbar-soft"
   >
    {visibleGroups.map((group, groupIndex) => (
     <div
      key={group.bookKey}
      className={cn("grid min-w-0 gap-1", groupIndex > 0 && "border-t border-border-subtle pt-2")}
     >
      {showBookHeadings ? (
       <Typography as="p" variant="bodySmall" tone="muted" className="px-2">
        {group.bookLabel}
       </Typography>
      ) : null}
      {group.lessons.map((lesson) => {
       const isChecked = selectedIds.has(lesson.id);
       const lessonTitle = stripLessonNumberPrefix(lesson.title);
       return (
        <label
         key={lesson.id}
         className={cn(
          "flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-1.5 transition-colors",
          isChecked
           ? "border-border-default/80 bg-bg-subtle/80 hover:bg-bg-subtle"
           : "border-transparent hover:bg-bg-subtle/50",
         )}
        >
         <Checkbox
          checked={isChecked}
          onCheckedChange={(checked) => onCheckedChange([lesson.id], checked === true)}
         />
         <span className="grid min-w-0 flex-1 gap-0.5">
          <Typography as="span" variant="label" weight="semibold">
           {t("lessonNumber", { number: lesson.number })}
          </Typography>
          {lessonTitle ? (
           <HanziAwareText text={lessonTitle} variant="bodySmall" tone="muted" clamp="one" />
          ) : null}
         </span>
         <Typography as="span" variant="bodySmall" tone="muted" className="shrink-0 tabular-nums">
          {t("wordCount", { count: lesson.vocabCount })}
         </Typography>
        </label>
       );
      })}
     </div>
    ))}
   </div>
  </div>
 );
}
