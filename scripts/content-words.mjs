// The content files name a word by its id in static-json/words.json. Scripts that read those files
// use these helpers to see what the app shows: the words themselves.
import {
 fillLessonWords,
 joinStoreWords,
 storeWordsOfRow,
} from "../src/features/hanzihome/static-json/lesson-words.ts";

/** The lessons of a book file, or of a file with several books, that list words. */
export const lessonsOf = (content) =>
 (content.books ?? [content])
  .flatMap((book) => book.lessons ?? [])
  .filter((lesson) => Array.isArray(lesson.vocab));

export const blocksOf = (lesson) => (lesson.sections ?? []).flatMap((section) => section.blocks);

/** A copy of `content` with every reference replaced by the word, as `words` has it. */
export function fillContentWords(content, words) {
 if (Array.isArray(content)) return content;
 const store = new Map(words.map((word) => [word.id, { traditional: "", ...word }]));
 const fillRow = ({ word, otherWords, ...own }) => ({
  ...joinStoreWords(storeWordsOfRow({ word, otherWords }, store)),
  ...own,
 });
 const fillLesson = (lesson) => {
  if (!Array.isArray(lesson.vocab)) return lesson;
  if (lesson.sections) return fillLessonWords(lesson, store);
  return { ...lesson, vocab: lesson.vocab.map(fillRow) };
 };
 const fillBook = (book) =>
  book.lessons ? { ...book, lessons: book.lessons.map(fillLesson) } : book;
 return {
  ...fillBook(content),
  ...(content.books && { books: content.books.map(fillBook) }),
  ...(content.groups && {
   groups: content.groups.map((group) => ({ ...group, items: group.items.map(fillRow) })),
  }),
  ...(content.canonical && {
   canonical: {
    ...content.canonical,
    vocabItems: content.canonical.vocabItems.map(({ word_id: id, ...own }) => {
     const [{ hanzi, pinyin, hanviet }] = storeWordsOfRow({ word: id }, store);
     return { ...own, word: hanzi, pinyin, han_viet: hanviet };
    }),
   },
  }),
 };
}
