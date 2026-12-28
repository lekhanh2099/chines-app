import "server-only";

import boyaAdvancedOne from "./courses/boya-9e-advanced-1.json";
import boyaAdvancedTwo from "./courses/boya-9e-advanced-2.json";
import hanyuTwoShang from "./courses/hanyu-q2-shang.json";
import hanyuTwoXia from "./courses/hanyu-q2-xia.json";
import hanyuThreeShang from "./courses/hanyu-q3-shang.json";
import hanyuThreeXia from "./courses/hanyu-q3-xia.json";
import {
 courseBookKeySchema,
 fillBookWords,
 getTextbookLesson,
 type CourseBookKey,
 type TextbookBook,
 type TextbookLesson,
} from "./business-chinese-static-content";
import { textbookBookSourceSchema } from "./textbook-source";

const courseBookKeys: readonly CourseBookKey[] = [
 "hanyu-q2-shang",
 "hanyu-q2-xia",
 "hanyu-q3-shang",
 "hanyu-q3-xia",
 "boya-9e-advanced-1",
 "boya-9e-advanced-2",
];

const _courseBooksByKey = new Map<CourseBookKey, TextbookBook>();

function getRawCourseBook(bookKey: CourseBookKey) {
 switch (bookKey) {
  case "hanyu-q2-shang":
   return hanyuTwoShang;
  case "hanyu-q2-xia":
   return hanyuTwoXia;
  case "hanyu-q3-shang":
   return hanyuThreeShang;
  case "hanyu-q3-xia":
   return hanyuThreeXia;
  case "boya-9e-advanced-1":
   return boyaAdvancedOne;
  case "boya-9e-advanced-2":
   return boyaAdvancedTwo;
 }
}

function getCourseTextbookBook(bookKey: CourseBookKey): TextbookBook {
 const cached = _courseBooksByKey.get(bookKey);
 if (cached !== undefined) return cached;
 const book = fillBookWords(textbookBookSourceSchema.parse(getRawCourseBook(bookKey)));
 _courseBooksByKey.set(bookKey, book);
 return book;
}

/** The converted course books with full lesson content; validated lazily per book. */
export function getCourseTextbookBooks(): readonly TextbookBook[] {
 return courseBookKeys.map((key) => getCourseTextbookBook(key));
}

/** A lesson of any book: bundled textbooks and converted course books. */
export function getTextbookLessonOnServer(
 bookKey: TextbookLesson["bookKey"],
 lessonNumber: number,
): TextbookLesson | null {
 const parsedKey = courseBookKeySchema.safeParse(bookKey);
 if (!parsedKey.success) {
  return getTextbookLesson(bookKey, lessonNumber);
 }
 const book = getCourseTextbookBook(parsedKey.data);
 return book.lessons.find((lesson) => lesson.number === lessonNumber) ?? null;
}
