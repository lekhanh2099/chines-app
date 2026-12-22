import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BusinessChineseStudyWorkspace } from "@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace";
import {
 courseBookKeySchema,
 getTextbookCatalogForBookKeys,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { getTextbookLessonOnServer } from "@/features/hanzihome/static-json/course-textbooks.server";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata({
 params,
}: Pick<PageProps<"/[locale]/textbooks/[book]">, "params">): Promise<Metadata> {
 const bookKey = courseBookKeySchema.safeParse((await params).book);
 if (!bookKey.success) notFound();
 const [book] = getTextbookCatalogForBookKeys([bookKey.data]);
 if (!book) notFound();
 return { title: book.label };
}

export default async function CourseTextbookPage({
 params,
 searchParams,
}: PageProps<"/[locale]/textbooks/[book]">) {
 const bookKey = courseBookKeySchema.safeParse((await params).book);
 if (!bookKey.success) notFound();
 const [book] = getTextbookCatalogForBookKeys([bookKey.data]);
 const [firstLesson] = book?.lessons ?? [];
 if (!book || !firstLesson) notFound();

 const query = await searchParams;
 const requested = typeof query.lesson === "string" ? Number(query.lesson) : firstLesson.number;
 const lessonNumber = book.lessons.some((item) => item.number === requested)
  ? requested
  : firstLesson.number;
 const lesson = getTextbookLessonOnServer(bookKey.data, lessonNumber);
 if (!lesson) notFound();

 return <BusinessChineseStudyWorkspace key={lesson.id} books={[book]} lesson={lesson} />;
}
