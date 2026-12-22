"use client";

import { useEffect } from "react";

import { AppLoading } from "@/components/ui/feedback/app-loading";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { buildTextbookHref } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import {
 getStudyTextbookCatalog,
 type TextbookBookSummary,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { useRouter } from "@/i18n/navigation";

export function resolveLastStudiedTextbookHref(
 textbooks: readonly TextbookBookSummary[],
 settings: ReturnType<typeof useLearningState>["state"]["settings"],
) {
 const studiedEntries = Object.entries(settings.bookLastStudiedAt ?? {})
  .filter(([key]) => key.startsWith("static:"))
  .toSorted((left, right) => {
   const leftMs = Date.parse(left[1]);
   const rightMs = Date.parse(right[1]);
   return (Number.isNaN(rightMs) ? 0 : rightMs) - (Number.isNaN(leftMs) ? 0 : leftMs);
  });

 let targetBook: TextbookBookSummary | undefined;
 for (const [key] of studiedEntries) {
  const matched = textbooks.find((book) => `static:${book.id}` === key);
  if (matched) {
   targetBook = matched;
   break;
  }
 }
 targetBook ??= textbooks[0];
 if (!targetBook) return "/hsk/han-thuong-mai";

 const resume = settings.bookResume?.[`static:${targetBook.id}`];
 const resumeLesson = targetBook.lessons.find((lesson) => lesson.id === resume?.lessonId);
 const targetLesson = resumeLesson ?? targetBook.lessons[0];
 return buildTextbookHref(
  targetBook.key,
  targetLesson?.number ?? 1,
  resumeLesson && resume?.module,
 );
}

/** Opens the lesson that was studied last. Until then the page only shows that it is loading. */
export function HanziHomeTextbookEntry() {
 const router = useRouter();
 const learning = useLearningState();

 useEffect(() => {
  // Notes and bookmarks still link to the former course workspace, which this address once was.
  const query = window.location.search.slice(1);
  if (query) {
   router.replace(`/hanzihome/legacy?${query}`);
   return;
  }
  if (learning.isLoading) return;
  const target = resolveLastStudiedTextbookHref(getStudyTextbookCatalog(), learning.state.settings);
  router.replace(target);
 }, [learning.isLoading, learning.state.settings, router]);

 return <AppLoading variant="page" />;
}
