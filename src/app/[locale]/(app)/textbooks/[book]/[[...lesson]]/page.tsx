import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BusinessChineseStudyWorkspace } from "@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace";
import {
 courseBookKeySchema,
 getTextbookCatalogForBookKeys,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { getTextbookLessonOnServer } from "@/features/hanzihome/static-json/course-textbooks.server";
import {
 resolveTextbookPage,
 textbookPageParams,
} from "@/features/hanzihome/static-json/textbook-lesson-page";

type LessonPageProps = Pick<PageProps<"/[locale]/textbooks/[book]/[[...lesson]]">, "params">;

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
 const bookKey = courseBookKeySchema.safeParse((await params).book);
 if (!bookKey.success) notFound();
 const [book] = getTextbookCatalogForBookKeys([bookKey.data]);
 if (!book) notFound();
 return { title: book.label };
}

export function generateStaticParams() {
 return courseBookKeySchema.options.flatMap((book) =>
  textbookPageParams(book).map((page) => ({ book, ...page })),
 );
}

export default async function CourseTextbookPage({ params }: LessonPageProps) {
 const { book, lesson } = await params;
 const bookKey = courseBookKeySchema.safeParse(book);
 if (!bookKey.success) notFound();
 const page = resolveTextbookPage(bookKey.data, lesson, getTextbookLessonOnServer);
 if (!page) notFound();

 return <BusinessChineseStudyWorkspace key={page.lesson.id} {...page} />;
}
