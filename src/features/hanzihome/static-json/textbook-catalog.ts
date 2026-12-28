import { z } from "zod";

import courseCatalogSeed from "./courses/catalog.json";
import textbookCatalogSeed from "./textbook-catalog.json";

/**
 * The textbook content contract and the lesson lists of every book. This module
 * is safe for the client bundle: it holds no lesson content. Lessons are read
 * on the server (`course-textbooks.server.ts`) and reach the client as route
 * props or through `/api/hanzihome/textbooks/[book]/lessons/[number]`.
 */
const businessChineseAudioTrackSchema = z.object({
 src: z.string().min(1),
 label: z.string().min(1).optional(),
 durationSec: z.number().positive().optional(),
});

const businessChineseAudioCueSchema = z.object({
 src: z.string().min(1),
 startSec: z.number().nonnegative(),
 endSec: z.number().positive(),
 label: z.string().min(1).optional(),
});

/** One word of the shared store (`words.json`): what it is, whichever lesson uses it. */
export const storeWordSchema = z.object({
 id: z.string().min(1),
 hanzi: z.string().min(1),
 traditional: z.string().default(""),
 pinyin: z.string().min(1),
 hanviet: z.string(),
});
export type StoreWord = z.output<typeof storeWordSchema>;

/** A shared word at one place of the content (a row of a lesson, a drill or a list). */
export const placedWordSchema = storeWordSchema.extend({
 /** The row, which a learner's own meaning for this place refers to. */
 id: z.string().min(1),
 wordId: z.string().min(1),
 /** What the word means in this place. */
 meaning: z.string(),
 /** Each word of a row that teaches several at once ("fēn / fèn"); absent for a single word. */
 words: z.array(storeWordSchema).optional(),
});
export type PlacedWord = z.output<typeof placedWordSchema>;

const lessonWordSchema = placedWordSchema.extend({ pos: z.string() });
export type LessonWord = z.output<typeof lessonWordSchema>;

export const textbookBlockSchema = z.object({
 id: z.string().min(1),
 type: z.enum(["paragraph", "subheading", "table"]),
 text: z.string(),
 rows: z.array(z.array(z.string())),
 /** The words a word table lists, one per body row. */
 words: z.array(lessonWordSchema).optional(),
 /** The table is the lesson's own word list: its rows follow `vocab`. */
 listsLessonWords: z.boolean().optional(),
 translation: z.string().optional(),
 speaker: z.string().optional(),
 answerColumnIndexes: z.array(z.number().int().nonnegative()).optional(),
 audioCue: businessChineseAudioCueSchema.optional(),
 /** Recording span of each sentence in the block, in reading order; `label` holds the sentence. */
 sentenceAudioCues: z.array(businessChineseAudioCueSchema).optional(),
 image: z
  .object({
   src: z.string().min(1),
   alt: z.string().min(1),
   width: z.number().int().positive(),
   height: z.number().int().positive(),
  })
  .optional(),
});

export const textbookSectionSchema = z.object({
 id: z.string().min(1),
 title: z.string().min(1),
 category: z.enum(["overview", "core", "text", "vocab", "grammar", "practice"]),
 audio: businessChineseAudioTrackSchema.optional(),
 blocks: z.array(textbookBlockSchema),
});

/**
 * Books converted from the former database courses.
 */
export const courseBookKeySchema = z.enum([
 "hanyu-q2-shang",
 "hanyu-q2-xia",
 "hanyu-q3-shang",
 "hanyu-q3-xia",
 "boya-9e-advanced-1",
 "boya-9e-advanced-2",
]);
export type CourseBookKey = z.output<typeof courseBookKeySchema>;

export const textbookLessonSchema = z.object({
 id: z.string().min(1),
 bookKey: z.enum([
  "tm2",
  "tm3",
  "nhip-cau",
  "doc-hieu",
  "khau-ngu",
  "nghe-han-ngu-3",
  ...courseBookKeySchema.options,
 ]),
 bookLabel: z.string().min(1),
 number: z.number().int().positive(),
 rawTitle: z.string().min(1),
 title: z.string().min(1),
 intro: z.array(z.string()),
 sections: z.array(textbookSectionSchema),
 vocab: z.array(lessonWordSchema.extend({ meaning: z.string().min(1) })),
});

/** Skill-hub listening textbooks: dictation-only review, linked under `/skills`. */
export function isListeningSkillBookKey(bookKey: z.output<typeof textbookLessonSchema>["bookKey"]) {
 return bookKey === "nghe-han-ngu-3";
}

export const textbookBookSchema = z.object({
 id: z.string().min(1),
 key: textbookLessonSchema.shape.bookKey,
 label: z.string().min(1),
 sourceFile: z.string().min(1),
 lessons: z.array(textbookLessonSchema).min(1),
});

export type TextbookBook = z.infer<typeof textbookBookSchema>;

const textbookBookSummarySchema = z.object({
 id: z.string().min(1),
 key: textbookLessonSchema.shape.bookKey,
 label: z.string().min(1),
 lessons: z.array(
  z.object({
   id: z.string().min(1),
   bookKey: textbookLessonSchema.shape.bookKey,
   number: z.number().int().positive(),
   title: z.string().min(1),
   vocabCount: z.number().int().nonnegative(),
  }),
 ),
});

const _courseCatalog: z.output<typeof textbookBookSummarySchema>[][] = [];
/** The converted course books with their lesson lists (no lesson content). */
export function getCourseTextbookCatalog() {
 if (_courseCatalog.length === 0) {
  _courseCatalog.push(z.array(textbookBookSummarySchema).parse(courseCatalogSeed));
 }
 const [catalog = []] = _courseCatalog;
 return catalog;
}

const _textbookCatalog: z.output<typeof textbookBookSummarySchema>[][] = [];
/** The bundled textbooks with their lesson lists (no lesson content). */
export function getTextbookCatalog() {
 if (_textbookCatalog.length === 0) {
  _textbookCatalog.push(z.array(textbookBookSummarySchema).parse(textbookCatalogSeed));
 }
 const [catalog = []] = _textbookCatalog;
 return catalog;
}

/** Lesson lists of the given books, bundled or course, in the requested order. */
export function getTextbookCatalogForBookKeys(bookKeys: readonly TextbookLesson["bookKey"][]) {
 const catalog = [...getTextbookCatalog(), ...getCourseTextbookCatalog()];
 return bookKeys.flatMap((key) => catalog.filter((book) => book.key === key));
}

/** All study textbooks exposed in the unified textbook selector (excludes hidden tm2 and listening skill books). */
export function getStudyTextbookCatalog() {
 return [
  ...getCourseTextbookCatalog(),
  ...getTextbookCatalog().filter(
   (book) => book.key !== "tm2" && !isListeningSkillBookKey(book.key),
  ),
 ];
}

export type TextbookLesson = z.infer<typeof textbookLessonSchema>;
export type TextbookBookSummary = ReturnType<typeof getTextbookCatalog>[number];
