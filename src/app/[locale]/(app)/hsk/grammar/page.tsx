import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { HskGrammarStudyWorkspace } from "@/features/hanzihome/components/grammar/HskGrammarStudyWorkspace";
import {
 getStaticStudioCourseCatalog,
 getStaticStudioLessonDetail,
} from "@/features/hanzihome/static-json/studio-static-content";

const studioGrammarCourseId = "hanzihome-studio-grammar";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("hskGrammar") };
}

export default async function HskGrammarPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const params = await searchParams;
 const requestedLevel = typeof params.level === "string" ? params.level : "";
 const requestedPointId = typeof params.point === "string" ? params.point : "";
 const catalog = getStaticStudioCourseCatalog(studioGrammarCourseId);
 if (!catalog) notFound();

 const selectedLessonSummary =
  catalog.lessons.find((lesson) => lesson.bookTitle === requestedLevel) ?? catalog.lessons[0];
 if (!selectedLessonSummary) notFound();

 const lesson = getStaticStudioLessonDetail(selectedLessonSummary.id);
 if (!lesson) notFound();

 const point = lesson.grammar.find((item) => item.id === requestedPointId) ?? lesson.grammar[0];
 if (!point) notFound();

 return <HskGrammarStudyWorkspace levels={catalog.lessons} lesson={lesson} openedPoint={point} />;
}
