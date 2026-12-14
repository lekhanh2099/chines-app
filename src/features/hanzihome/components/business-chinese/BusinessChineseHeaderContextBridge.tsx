"use client";

import { useEffect, useMemo } from "react";
import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import {
 AppHeaderBreadcrumb,
 AppHeaderBreadcrumbItem,
 AppHeaderBreadcrumbLink,
 AppHeaderBreadcrumbSeparator,
} from "@/components/layout/header/app-header-breadcrumb";
import { buildTextbookHref } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import {
 isListeningSkillBookKey,
 type TextbookBookSummary,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { focusModeStore } from "@/stores/shell/focus-mode-store";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";
import { BusinessChineseBookSelector } from "./BusinessChineseBookSelector";
import { BusinessChineseLessonActions } from "./BusinessChineseWorkspaceToolbar";
import { BusinessChineseLessonSelector } from "./BusinessChineseLessonSelector";

const headerOwnerId = "business-chinese-study";

export function BusinessChineseHeaderContextBridge({
 books,
 lesson,
 isLessonBookmarked,
 onToggleLessonBookmark,
}: {
 books: TextbookBookSummary[];
 lesson: TextbookLesson;
 isLessonBookmarked: boolean;
 onToggleLessonBookmark: () => void;
}) {
 const t = useTranslations("BusinessChinese");
 const tNavigation = useTranslations("Shell.navigation.items");
 const isSkillsHubBook = isListeningSkillBookKey(lesson.bookKey);
 const parentHref = isSkillsHubBook ? "/skills" : "/hanzihome";
 const libraryLabel = tNavigation(isSkillsHubBook ? "skillsHub" : "lessons");
 const focusModeEnabled = useSelector(focusModeStore, (state) => state.enabled);
 const selectedBook = books.find((book) => book.key === lesson.bookKey);

 const content = useMemo(
  () => (
   <>
    <AppHeaderBreadcrumb
     aria-label={t("lessonSelectLabel")}
     className="min-w-0 max-w-full justify-self-start"
    >
     {isSkillsHubBook ? (
      <>
       <AppHeaderBreadcrumbItem className="hidden 2xl:inline-flex shrink-0">
        <AppHeaderBreadcrumbLink
         href={parentHref}
         disabled={focusModeEnabled}
         className="shrink-0"
         title={libraryLabel}
        >
         {libraryLabel}
        </AppHeaderBreadcrumbLink>
       </AppHeaderBreadcrumbItem>
       <AppHeaderBreadcrumbSeparator className="hidden 2xl:inline-flex" />
       <AppHeaderBreadcrumbItem className="hidden sm:inline-flex min-w-0 shrink-0">
        <AppHeaderBreadcrumbLink
         href={buildTextbookHref(lesson.bookKey, 1)}
         disabled={focusModeEnabled}
         className="max-w-[10rem] sm:max-w-[14rem] truncate font-medium text-foreground shrink-0"
         title={selectedBook?.label ?? lesson.bookLabel}
        >
         {selectedBook?.label ?? lesson.bookLabel}
        </AppHeaderBreadcrumbLink>
       </AppHeaderBreadcrumbItem>
       <AppHeaderBreadcrumbSeparator className="hidden sm:inline-flex" />
      </>
     ) : (
      <>
       <AppHeaderBreadcrumbItem className="min-w-0 shrink-0">
        <BusinessChineseBookSelector
         currentBookKey={lesson.bookKey}
         currentBookLabel={selectedBook?.label ?? lesson.bookLabel}
         focusModeEnabled={focusModeEnabled}
        />
       </AppHeaderBreadcrumbItem>
       <AppHeaderBreadcrumbSeparator />
      </>
     )}
     <AppHeaderBreadcrumbItem className="min-w-0">
      <BusinessChineseLessonSelector
       books={books}
       lesson={lesson}
       focusModeEnabled={focusModeEnabled}
      />
     </AppHeaderBreadcrumbItem>
    </AppHeaderBreadcrumb>
    <BusinessChineseLessonActions
     isLessonBookmarked={isLessonBookmarked}
     onToggleLessonBookmark={onToggleLessonBookmark}
    />
   </>
  ),
  [
   books,
   focusModeEnabled,
   isSkillsHubBook,
   lesson,
   parentHref,
   selectedBook,
   t,
   libraryLabel,
   isLessonBookmarked,
   onToggleLessonBookmark,
  ],
 );

 useEffect(() => {
  headerToolbarStore.actions.setOwnedContent(headerOwnerId, content);
 }, [content]);

 useEffect(
  () => () => {
   headerToolbarStore.actions.clearOwnedContent(headerOwnerId);
  },
  [],
 );

 return null;
}
