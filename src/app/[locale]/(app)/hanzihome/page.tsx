import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound, permanentRedirect } from "next/navigation";

import { HanziHomeTextbookEntry } from "@/features/hanzihome/HanziHomeTextbookEntry";
import { buildTextbookHref } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { getStudyTextbookCatalog } from "@/features/hanzihome/static-json/textbook-catalog";
import { legacyCourseLessonHref } from "@/features/hanzihome/static-json/course-legacy-routes";
import { isAppLocale, localizePathname } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("lessons") };
}

export default async function HanziHomePage({
 params,
 searchParams,
}: PageProps<"/[locale]/hanzihome">) {
 const { locale } = await params;
 if (!isAppLocale(locale)) notFound();

 const query = await searchParams;
 const moduleParam = Array.isArray(query.module) ? query.module[0] : query.module;

 if (moduleParam === "radicals") {
  const nextParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
   if (key === "module" || value === undefined) continue;
   for (const item of Array.isArray(value) ? value : [value]) nextParams.append(key, item);
  }

  const target = nextParams.size > 0 ? `/radicals?${nextParams.toString()}` : "/radicals";
  permanentRedirect(localizePathname(target, locale));
 }

 const first = (value: (typeof query)[string]) => (Array.isArray(value) ? value[0] : value);
 const convertedCourseHref = legacyCourseLessonHref({
  courseId: first(query.courseId),
  bookId: first(query.bookId),
  lesson: first(query.lesson),
  lessonId: first(query.lessonId),
  module: moduleParam,
 });
 if (convertedCourseHref) permanentRedirect(localizePathname(convertedCourseHref, locale));

 if (first(query.courseId) === "hanzihome-studio-grammar") {
  const levelMatch = /^hanzihome-studio-grammar:(?:book|lesson):(HSK[1-6])$/u.exec(
   first(query.bookId) ?? first(query.lessonId) ?? "",
  );
  const target = levelMatch ? `/hsk/grammar?level=${levelMatch[1]}` : "/hsk/grammar";
  permanentRedirect(localizePathname(target, locale));
 }

 const collectionParam = first(query.collection);
 if (collectionParam) {
  const matchedBook = getStudyTextbookCatalog().find(
   (book) => book.id === collectionParam || book.key === collectionParam,
  );
  if (matchedBook) {
   permanentRedirect(localizePathname(buildTextbookHref(matchedBook.key, 1), locale));
  }
 }

 return <HanziHomeTextbookEntry />;
}
