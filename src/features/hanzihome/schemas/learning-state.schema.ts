import * as z from "zod";
import {
 readerFontSchema,
 readerSizeSchema,
 readerRevealModeSchema,
} from "@/features/reader/model/reader-display";

export const hanziReaderFontSchema = z
 .enum([
  "system",
  "songti",
  "noto-sans",
  "pinyin",
  "kaiti",
  "fangsong",
  "ma-shan",
  "xiaowei",
  "kai",
  "mengshen",
 ])
 .transform((font) => (font === "kai" || font === "mengshen" ? "system" : font))
 .pipe(readerFontSchema);
export const hanziReaderSizeSchema = readerSizeSchema;
const lessonTextRevealModeSchema = readerRevealModeSchema;
export const moduleSchema = z.enum([
 "overview",
 "lessonText",
 "practice",
 "listening",
 "dictation",
 "script",
 "notes",
 "vocab",
 "grammar",
 "radicals",
 "review",
]);

const lessonTextDisplayModeSchema = z.object({
 showPinyin: z.boolean(),
 autoDetectPinyin: z.boolean().optional().default(false),
 showMeaning: z.boolean(),
 showAnswers: z.boolean(),
 showSeparableVerbs: z.boolean().optional().default(true),
 hanziFont: hanziReaderFontSchema,
 hanziSize: hanziReaderSizeSchema,
 revealMode: lessonTextRevealModeSchema.optional().default("always"),
});

/** A word in the learner's part of the shared store: one they added, or one of the store they saved. */
export const customVocabItemSchema = z.object({
 id: z.string().min(1),
 /** The store word (`words.json`) that a saved item stands for; a word the learner typed has none. */
 wordId: z.string().min(1).optional(),
 /** The content row a word was saved from; its meaning is the one the learner wants to study. */
 placeId: z.string().min(1).optional(),
 hanzi: z.string().trim().min(1),
 pinyin: z.string().trim().default(""),
 meaning: z.string().trim().min(1),
 hanviet: z.string().trim().optional(),
 pos: z.string().trim().optional(),
 note: z.string().trim().optional(),
 exampleZh: z.string().trim().optional(),
 exampleVi: z.string().trim().optional(),
 sourceLabel: z.string().trim().optional(),
 createdAt: z.string(),
});

const bookStudiedAtSchema = z.iso.datetime();

const editedTextSchema = z.string().trim().min(1);

/** How the learner writes a store word. A part that is absent stays as the store has it. */
const wordEditSchema = z.object({
 pinyin: editedTextSchema.optional(),
 hanviet: editedTextSchema.optional(),
 editedAt: z.iso.datetime(),
});

/** What a store word means to the learner at one place of the content. */
const meaningEditSchema = z.object({
 wordId: z.string().min(1),
 meaning: editedTextSchema,
 editedAt: z.iso.datetime(),
});

const readingsSchema = z.array(z.string().regex(/^[a-zv]+[1-5]$/u)).min(1);

/** How characters of a text read, with the words around them (`pronunciation/learned-readings.ts`). */
const readingEditSchema = z.object({
 placeId: z.string().min(1),
 clause: z.string().min(1),
 /** Where `text` starts in `clause`. */
 start: z.number().int().nonnegative(),
 text: z.string().min(1),
 readings: readingsSchema,
 editedAt: z.iso.datetime(),
});

/** How a store word reads at one place of the content. */
const placePinyinEditSchema = z.object({
 wordId: z.string().min(1),
 pinyin: editedTextSchema,
 readings: readingsSchema,
 editedAt: z.iso.datetime(),
});

export const userLearningStateSchema = z.object({
 settings: z
  .object({
   lastCourseId: z.string().optional(),
   lastLessonId: z.string().optional(),
   lastModule: moduleSchema.optional(),
   density: z.enum(["comfortable", "compact", "focus"]).optional(),
   vocabDetailTab: z.string().optional(),
   libraryCollectionOrder: z.array(z.string().min(1)).optional(),
   // Textbook keys pinned to the top of the study textbook selector.
   pinnedBooks: z.array(z.string().min(1)).optional(),
   // Library collections (`group:*` / `static:*`) the learner chose to hide from the library grid.
   libraryHiddenCollections: z.array(z.string().min(1)).optional(),
   libraryResumeOrder: z.array(z.string().min(1)).optional(),
   lessonTextDisplayMode: lessonTextDisplayModeSchema.optional(),
   bookDisplayModes: z.record(z.string(), lessonTextDisplayModeSchema).optional(),
   // Mandarin voices for alternating dialogue speakers (first speaker → a, second → b).
   dialogueVoices: z.object({ a: z.string().min(1), b: z.string().min(1) }).optional(),
   bookResume: z
    .record(
     z.string(),
     z.object({
      lessonId: z.string().min(1),
      module: z.string().min(1),
     }),
    )
    .optional(),
   // When each book was last studied, keyed like `bookResume` (`catalog:*` /
   // `static:*`). Orders "continue learning" by real recency across catalog and
   // static textbooks. Absent in legacy state written before it existed.
   bookLastStudiedAt: z.record(z.string().min(1), bookStudiedAtSchema).optional(),
   customVocab: z.array(customVocabItemSchema).optional(),
   // What the learner changed of the shared words, by word id and by content row id. The words
   // themselves stay in the content files; undoing the last edit leaves an empty record.
   wordEdits: z.record(z.string().min(1), wordEditSchema).optional(),
   meaningEdits: z.record(z.string().min(1), meaningEditSchema).optional(),
   // The pinyin the learner corrected: in a text by its words, and in a word row by its id.
   readingEdits: z.record(z.string().min(1), readingEditSchema).optional(),
   placePinyinEdits: z.record(z.string().min(1), placePinyinEditSchema).optional(),
  })
  .default({}),
 bookmarks: z
  .object({
   lessons: z.array(z.string()).optional(),
   vocab: z.array(z.string()).optional(),
   grammar: z.array(z.string()).optional(),
   radicals: z.array(z.string()).optional(),
  })
  .default({}),
});
