import { textbookLessonTabs } from "@/lib/textbook-address";

import type { getTextbookLesson } from "./business-chinese-static-content";
import { getTextbookCatalogForBookKeys, type TextbookLesson } from "./textbook-catalog";

/** The pages to build for a book: its own address and one for every lesson. */
export function textbookPageParams(bookKey: TextbookLesson["bookKey"]): { lesson: string[] }[] {
 const lessons = getTextbookCatalogForBookKeys([bookKey]).flatMap((book) => book.lessons);
 return [{ lesson: [] }, ...lessons.map(({ number }) => ({ lesson: [String(number)] }))];
}

/**
 * What the path behind a book's address opens: the first lesson without one, the fourth for `4` and
 * its vocabulary for `4/vocab`. `null` when there is no such page.
 */
export function resolveTextbookPage(
 bookKey: TextbookLesson["bookKey"],
 path: string[] = [],
 getLesson: typeof getTextbookLesson,
) {
 const books = getTextbookCatalogForBookKeys([bookKey]);
 const lessons = books.flatMap((book) => book.lessons);
 const [number, tab = "", ...rest] = path;
 const summary =
  number === undefined ? lessons[0] : lessons.find((item) => String(item.number) === number);
 if (!summary || rest.length > 0 || (tab && !textbookLessonTabs.includes(tab))) return null;

 const lesson = getLesson(bookKey, summary.number);
 return lesson ? { books, lesson, tab } : null;
}
