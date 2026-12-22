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
 return { title: t("readingComprehension") };
}

export default async function ReadingComprehensionPage({
 searchParams,
}: Pick<PageProps<"/[locale]/hsk/doc-hieu">, "searchParams">) {
 const params = await searchParams;
 const requestedLesson = typeof params.lesson === "string" ? Number(params.lesson) : 1;
 const lessonNumber =
  Number.isInteger(requestedLesson) && requestedLesson >= 1 && requestedLesson <= 18
   ? requestedLesson
   : 1;
 const lesson = getTextbookLesson("doc-hieu", lessonNumber);
 if (!lesson) notFound();

 return (
  <BusinessChineseStudyWorkspace
   key={lesson.id}
   books={getTextbookCatalogForBookKeys(["doc-hieu"])}
   lesson={lesson}
  />
 );
}
