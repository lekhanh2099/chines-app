import * as z from "zod";
import {
 readerFontSchema,
 readerSizeSchema,
 readerRevealModeSchema,
} from "@/features/reader/model/reader-display";

export const learningStatusSchema = z.enum(["new", "learning", "known", "hard"]);
export const reviewResultSchema = z.enum(["again", "hard", "known"]);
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

export const progressItemSchema = z.object({
 level: z.number().int().min(0),
 status: learningStatusSchema,
 lastReviewedAt: z.string().optional(),
});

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

export const customVocabItemSchema = z.object({
 id: z.string().min(1),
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

export const userLearningStateSchema = z.object({
 settings: z
  .object({
   lastCourseId: z.string().optional(),
   lastLessonId: z.string().optional(),
   lastModule: moduleSchema.optional(),
   density: z.enum(["comfortable", "compact", "focus"]).optional(),
   vocabDetailTab: z.string().optional(),
   libraryCollectionOrder: z.array(z.string().min(1)).optional(),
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
  })
  .default({}),
 progress: z
  .object({
   vocab: z.record(z.string(), progressItemSchema).optional(),
   grammar: z.record(z.string(), progressItemSchema).optional(),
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
 reviewHistory: z
  .array(
   z.object({
    type: z.enum(["vocab", "grammar", "radical"]),
    id: z.string(),
    label: z.string().optional(),
    result: reviewResultSchema,
    answeredAt: z.string(),
   }),
  )
  .default([]),
});
