import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { BusinessChineseStudyWorkspace } from "@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace";
import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("listeningQ3") };
}

export default async function ListeningQ3Page({
 searchParams,
}: Pick<PageProps<"/[locale]/skills/nghe-han-ngu-3">, "searchParams">) {
 const params = await searchParams;
 const books = getTextbookCatalogForBookKeys(["nghe-han-ngu-3"]);
 const requestedLesson = typeof params.lesson === "string" ? Number(params.lesson) : 1;
 const lessonNumber = books.some((book) =>
  book.lessons.some((lesson) => lesson.number === requestedLesson),
 )
  ? requestedLesson
  : 1;
 const lesson = getTextbookLesson("nghe-han-ngu-3", lessonNumber);
 if (!lesson) notFound();

 return <BusinessChineseStudyWorkspace key={lesson.id} books={books} lesson={lesson} />;
}
