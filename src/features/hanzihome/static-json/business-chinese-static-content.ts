import { z } from "zod";

import businessChineseSeed from "./business-chinese.json";
import chineseBridgeSeed from "./nhip-cau.json";
import readingComprehensionSeed from "./doc-hieu.json";
import spokenChineseSeed from "./khau-ngu.json";
import listeningQ3Seed from "./nghe-han-ngu-3.json";
import { fillLessonWords } from "./lesson-words";
import type { TextbookBook, TextbookLesson } from "./textbook-catalog";
import {
 textbookBookSourceSchema,
 textbookLessonSourceSchema,
 type TextbookBookSource,
} from "./textbook-source";
import { getStoreWords } from "./words-static-content";

// Lesson content of the bundled textbooks. Keep this module out of the client
// bundle (it imports ~5 MB of JSON): client code uses `./textbook-catalog`.
export * from "./textbook-catalog";

/** A book as the app shows it: the shared words written into its lessons. */
export function fillBookWords(book: TextbookBookSource): TextbookBook {
 const store = getStoreWords();
 return { ...book, lessons: book.lessons.map((lesson) => fillLessonWords(lesson, store)) };
}

const businessChineseBookKeySchema = z.enum(["tm2", "tm3"]);

const businessChineseCorpusSchema = z.object({
 meta: z.object({
  title: z.string().min(1),
  version: z.number().int().positive(),
  lessonCount: z.number().int().positive(),
  vocabCount: z.number().int().positive(),
 }),
 books: z
  .array(
   textbookBookSourceSchema.extend({
    key: businessChineseBookKeySchema,
    lessons: z
     .array(textbookLessonSourceSchema.extend({ bookKey: businessChineseBookKeySchema }))
     .length(10),
   }),
  )
  .length(2),
});

function readBusinessChineseCorpus() {
 const { meta, books } = businessChineseCorpusSchema.parse(businessChineseSeed);
 return { meta, books: books.map(fillBookWords) };
}

let _businessChineseCorpus: ReturnType<typeof readBusinessChineseCorpus> | null = null;
export function getBusinessChineseCorpus() {
 _businessChineseCorpus ??= readBusinessChineseCorpus();
 return _businessChineseCorpus;
}

let _chineseBridgeBook: TextbookBook | null = null;
function getChineseBridgeBook(): TextbookBook {
 if (!_chineseBridgeBook) {
  _chineseBridgeBook = fillBookWords(
   textbookBookSourceSchema
    .extend({
     key: z.literal("nhip-cau"),
     lessons: z
      .array(textbookLessonSourceSchema.extend({ bookKey: z.literal("nhip-cau") }))
      .length(15),
    })
    .parse(chineseBridgeSeed),
  );
 }
 return _chineseBridgeBook;
}

let _readingComprehensionBook: TextbookBook | null = null;
function getReadingComprehensionBook(): TextbookBook {
 if (!_readingComprehensionBook) {
  _readingComprehensionBook = fillBookWords(
   textbookBookSourceSchema
    .extend({
     key: z.literal("doc-hieu"),
     lessons: z
      .array(textbookLessonSourceSchema.extend({ bookKey: z.literal("doc-hieu") }))
      .length(18),
    })
    .parse(readingComprehensionSeed),
  );
 }
 return _readingComprehensionBook;
}

let _spokenChineseBook: TextbookBook | null = null;
function getSpokenChineseBook(): TextbookBook {
 if (!_spokenChineseBook) {
  _spokenChineseBook = fillBookWords(
   textbookBookSourceSchema
    .extend({
     key: z.literal("khau-ngu"),
     lessons: z
      .array(textbookLessonSourceSchema.extend({ bookKey: z.literal("khau-ngu") }))
      .length(24),
    })
    .parse(spokenChineseSeed),
  );
 }
 return _spokenChineseBook;
}

let _listeningQ3Book: TextbookBook | null = null;
function getListeningQ3Book(): TextbookBook {
 if (!_listeningQ3Book) {
  _listeningQ3Book = fillBookWords(
   textbookBookSourceSchema
    .extend({
     key: z.literal("nghe-han-ngu-3"),
     lessons: z
      .array(textbookLessonSourceSchema.extend({ bookKey: z.literal("nghe-han-ngu-3") }))
      .length(12),
    })
    .parse(listeningQ3Seed),
  );
 }
 return _listeningQ3Book;
}

/** The bundled book for `key`; `null` for a course book, whose lessons live on the server. */
function getBookByKey(key: TextbookLesson["bookKey"]): TextbookBook | null {
 switch (key) {
  case "tm2":
  case "tm3":
   return getBusinessChineseCorpus().books.find((b) => b.key === key) ?? null;
  case "nhip-cau":
   return getChineseBridgeBook();
  case "doc-hieu":
   return getReadingComprehensionBook();
  case "khau-ngu":
   return getSpokenChineseBook();
  case "nghe-han-ngu-3":
   return getListeningQ3Book();
  default:
   return null;
 }
}

/**
 * A lesson of a bundled textbook. Course books return `null` here: use
 * `getTextbookLessonOnServer` for them.
 */
export function getTextbookLesson(bookKey: TextbookLesson["bookKey"], lessonNumber: number) {
 const book = getBookByKey(bookKey);
 return book?.lessons.find((lesson) => lesson.number === lessonNumber) ?? null;
}
