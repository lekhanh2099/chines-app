"use client";

import { useState } from "react";
import { FolderPlus, ListChecks, PictureInPicture2, RotateCw, Search } from "lucide-react";
import { useTranslations } from "next-intl";

import {
 SidePanel,
 SidePanelCount,
 SidePanelMiniItem,
 SidePanelSheet,
 SidePanelTrigger,
 useSidePanelSize,
} from "@/components/layout/workspace/side-panel";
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
import { HanziInlineText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { cn } from "@/lib/utils";
import { ItVocabScopeSelect } from "./UnifiedVocabStudyHubScopeSelects";
import { VocabHubSourceSelect } from "./UnifiedVocabStudyHubSourceSelect";
import type { useVocabStudyHubDeck } from "./useVocabStudyHubDeck";
import type { BookmarkedTextbookGroup } from "./vocab-hub-adapter";
import { stripLessonNumberPrefix } from "./vocab-hub-model";

type VocabStudyHubDeck = ReturnType<typeof useVocabStudyHubDeck>;

const ALL_BOOKS = "all";
const PANEL_ID = "vocab-lessons";

/**
 * The "Chọn bài" column: source, textbook and lesson checkboxes (or the source's own scope
 * picker), the selected summary with "Bỏ chọn", and the PiP launcher. Below `lg` one button
 * sums up the choice and opens the same content in a sheet, so the words stay first on a phone.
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
 const [isSheetOpen, setIsSheetOpen] = useState(false);
 const { setIsMini } = useSidePanelSize(PANEL_ID);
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

 const totals = isBookmarked
  ? t("pickerMeta", {
     lessons: deck.totalBookmarkedLessons,
     words: deck.allBookmarkedVocabCount,
    })
  : undefined;
 const content = (
  <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 px-1">
   <VocabHubSourceSelect deck={deck} size="sm" className="w-full shrink-0" />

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
     onClick={() => {
      setIsSheetOpen(false);
      onToggleVaultDrawer();
     }}
    >
     <FolderPlus />
     <span>
      {isVaultDrawerOpen
       ? t("vaultHide")
       : t("vaultManage", { count: deck.customVocabItems.length })}
     </span>
    </Button>
   ) : null}
  </div>
 );
 const pipLabel = isPipActive ? t("learningInPip") : t("learnInPip");
 const footer = (
  // Two rows in the panel; one row in the sheet, so a phone shows more lessons.
  <div className="grid min-w-0 flex-1 gap-2 in-data-[slot=side-panel-sheet]:grid-cols-[minmax(0,1fr)_auto] in-data-[slot=side-panel-sheet]:gap-3">
   <div className="flex min-h-8 min-w-0 items-center justify-between gap-1">
    <Typography as="p" variant="caption" tone="muted" className="tabular-nums">
     {isBookmarked || isLibrary
      ? t("selectedSummary", {
         lessons: checkedLessonCount,
         words: isLibrary ? anyLesson.checkedVocabCount : selectedWordCount,
        })
      : t("summaryWords", { count: selectedWordCount })}
    </Typography>
    {checkedLessonCount > 0 ? (
     <Button
      type="button"
      variant="ghost"
      size="inline"
      className="min-h-9 shrink-0 in-data-[slot=side-panel-sheet]:min-h-11"
      onClick={clearCheckedLessons}
     >
      {t("clearSelection")}
     </Button>
    ) : null}
   </div>
   <Button
    type="button"
    size="touch"
    variant={isPipActive ? "active" : "default"}
    disabled={!canLaunchPip}
    onClick={() => {
     setIsSheetOpen(false);
     onLaunchPip();
    }}
   >
    <PictureInPicture2 />
    <span>{pipLabel}</span>
   </Button>
  </div>
 );

 return (
  <>
   <SidePanel
    panelId={PANEL_ID}
    label={t("pickerTitle")}
    count={totals}
    ownsScroll={false}
    sticky
    inset
    className="hidden lg:flex"
    footer={footer}
    miniFooter={
     <SidePanelMiniItem
      label={pipLabel}
      active={isPipActive}
      disabled={!canLaunchPip}
      onClick={onLaunchPip}
     >
      <PictureInPicture2 />
     </SidePanelMiniItem>
    }
    mini={
     <>
      <SidePanelMiniItem label={t("lessonSearch")} onClick={() => setIsMini(false)}>
       <Search />
      </SidePanelMiniItem>
      <SidePanelMiniItem
       label={`${selectionTitle} · ${t("wordCount", { count: selectedWordCount })}`}
       active
       onClick={() => setIsMini(false)}
      >
       <ListChecks />
       {checkedLessonCount > 0 ? <span>{checkedLessonCount}</span> : null}
      </SidePanelMiniItem>
     </>
    }
   >
    {content}
   </SidePanel>

   <SidePanelTrigger
    label={t("pickerToggle")}
    icon={<ListChecks />}
    meta={
     isBookmarked
      ? t("pickerMeta", { lessons: selectedBookmarkedLessons.length, words: selectedWordCount })
      : t("wordCount", { count: selectedWordCount })
    }
    className="lg:hidden"
    onClick={() => setIsSheetOpen(true)}
   >
    {selectionTitle}
   </SidePanelTrigger>
   <SidePanelSheet
    open={isSheetOpen}
    onOpenChange={setIsSheetOpen}
    label={t("pickerTitle")}
    count={totals}
    ownsScroll={false}
    footer={footer}
   >
    {content}
   </SidePanelSheet>
  </>
 );
}

/** 36px in the panel, 44px in the phone sheet, like the shared panel rows. */
const checkRowClassName =
 "flex min-h-9 min-w-0 shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-2 transition-colors hover:bg-surface-raised/70 in-data-[slot=side-panel-sheet]:min-h-11";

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
  <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
   {groups.length > 1 ? (
    <Select value={bookKey} onValueChange={setBookKey}>
     <SelectTrigger aria-label={t("bookSelect")} size="sm" className="w-full min-w-0 shrink-0">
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

   <label className="relative flex min-w-0 shrink-0">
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

   <label className={checkRowClassName}>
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
    className="grid min-h-0 min-w-0 flex-1 content-start gap-2 overflow-y-auto overscroll-contain scrollbar-soft"
   >
    {visibleGroups.map((group, groupIndex) => (
     <div
      key={group.bookKey}
      className={cn("grid min-w-0 gap-0.5", groupIndex > 0 && "border-t border-border-subtle pt-2")}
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
         title={lesson.title}
         className={cn(checkRowClassName, isChecked ? "text-text-primary" : "text-text-secondary")}
        >
         <Checkbox
          checked={isChecked}
          onCheckedChange={(checked) => onCheckedChange([lesson.id], checked === true)}
         />
         <span className="min-w-0 flex-1 truncate text-sm">
          {t("lessonNumber", { number: lesson.number })}
          {lessonTitle ? (
           <>
            {" · "}
            <HanziInlineText text={lessonTitle} />
           </>
          ) : null}
         </span>
         <SidePanelCount>{t("wordCount", { count: lesson.vocabCount })}</SidePanelCount>
        </label>
       );
      })}
     </div>
    ))}
   </div>
  </div>
 );
}
