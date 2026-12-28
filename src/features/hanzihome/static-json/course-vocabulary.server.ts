import "server-only";

import { z } from "zod";

import type {
 AggregateFilters,
 AggregateVocabItem,
} from "@/features/hanzihome/repositories/hanzihome-content-resources";

import { legacyCourseLessonIds } from "./course-legacy-routes";
import { getCourseTextbookBooks } from "./course-textbooks.server";
import vocabularyDetails from "./courses/vocab-details.json";
import { matchesStaticQuery } from "./studio-static-content";
import type { TextbookBook, TextbookLesson } from "./textbook-catalog";

/** Category, level and Chinese part of speech of a word, by lesson id and by the word's own id. */
const vocabularyDetailsSchema = z.record(
 z.string(),
 z.record(z.string(), z.tuple([z.string(), z.string().nullable(), z.string().nullable()])),
);

const defaultCategory = "Từ vựng";

function lessonVocabularyItems(
 book: TextbookBook,
 lesson: TextbookLesson,
 details: z.output<typeof vocabularyDetailsSchema>,
): AggregateVocabItem[] {
 const legacy = legacyCourseLessonIds(book.key, lesson.number);
 const courseId = legacy?.courseId ?? book.key;
 const lessonId = legacy?.lessonId ?? lesson.id;
 return lesson.vocab.map((word) => {
  const rowId = word.id.replace(`${lesson.id}-vocab-`, "");
  const [category, level, posZh] = details[lesson.id]?.[rowId] ?? [defaultCategory, null, null];
  return {
   id: `${lessonId}__${rowId}`,
   wordId: word.wordId,
   courseId,
   bookId: book.key,
   lessonId,
   lessonNumber: lesson.number,
   lessonOrder: lesson.number,
   lessonTitle: lesson.title,
   word: word.hanzi,
   pinyin: word.pinyin,
   hanViet: word.hanviet,
   meaning: word.meaning,
   category,
   level,
   pos: { vi: word.pos || null, zh: posZh },
  };
 });
}

const _courseVocabulary: AggregateVocabItem[][] = [];

/** Every word of the converted course books, in book and lesson order. */
function courseVocabulary() {
 if (_courseVocabulary.length === 0) {
  const details = vocabularyDetailsSchema.parse(vocabularyDetails);
  _courseVocabulary.push(
   getCourseTextbookBooks().flatMap((book) =>
    book.lessons.flatMap((lesson) => lessonVocabularyItems(book, lesson, details)),
   ),
  );
 }
 const [items] = _courseVocabulary;
 return items;
}

/** The words of the converted course books that match `filters`. */
export function getCourseVocabularyItems(filters: AggregateFilters): AggregateVocabItem[] {
 return courseVocabulary().filter(
  (item) =>
   (!filters.courseId || item.courseId === filters.courseId) &&
   (!filters.bookId || item.bookId === filters.bookId) &&
   (!filters.lessonId || item.lessonId === filters.lessonId) &&
   matchesStaticQuery(
    [item.word, item.pinyin, item.hanViet, item.meaning, item.category, item.lessonTitle],
    filters.q,
   ),
 );
}
