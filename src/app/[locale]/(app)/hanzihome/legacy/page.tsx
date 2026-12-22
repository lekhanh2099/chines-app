import { notFound, permanentRedirect } from "next/navigation";

import { buildTextbookHref } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { legacyCourseLessonHref } from "@/features/hanzihome/static-json/course-legacy-routes";
import { getStudyTextbookCatalog } from "@/features/hanzihome/static-json/textbook-catalog";
import { isAppLocale, localizePathname } from "@/i18n/config";

/** Where the query of a link to the former course workspace, `/hanzihome?courseId=…`, leads now. */
export default async function LegacyHanziHomePage({
 params,
 searchParams,
}: PageProps<"/[locale]/hanzihome/legacy">) {
 const { locale } = await params;
 if (!isAppLocale(locale)) notFound();

 const query = await searchParams;
 const first = (value: (typeof query)[string]) => (Array.isArray(value) ? value[0] : value);
 const moduleParam = first(query.module);

 if (moduleParam === "radicals") {
  const nextParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
   if (key === "module" || value === undefined) continue;
   for (const item of Array.isArray(value) ? value : [value]) nextParams.append(key, item);
  }

  const target = nextParams.size > 0 ? `/radicals?${nextParams.toString()}` : "/radicals";
  permanentRedirect(localizePathname(target, locale));
 }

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

 const collection = first(query.collection);
 const book = getStudyTextbookCatalog().find(
  (item) => item.id === collection || item.key === collection,
 );
 permanentRedirect(localizePathname(book ? buildTextbookHref(book.key, 1) : "/hanzihome", locale));
}
