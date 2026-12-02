import { z } from "zod";

export const ExamTabIdSchema = z.enum([
 "marked-vocab",
 "translation",
 "error-correction",
 "word-order",
 "grammar-drills",
]);
export type ExamTabId = z.infer<typeof ExamTabIdSchema>;

export const ExamStudyModeSchema = z.enum(["practice", "quick-review"]);
export type ExamStudyMode = z.infer<typeof ExamStudyModeSchema>;

export const ExamSourceTagSchema = z.enum([
 "co-huong",
 "thay-minh",
 "class-set",
 "review-1-6",
 "textbook-practice",
]);
export type ExamSourceTag = z.infer<typeof ExamSourceTagSchema>;

export const TranslationDirectionSchema = z.enum(["vi-to-zh", "zh-to-vi"]);
export type TranslationDirection = z.infer<typeof TranslationDirectionSchema>;

export const TranslationSentenceSchema = z.object({
 id: z.string().min(1),
 lessonKey: z.string().min(1),
 lessonLabel: z.string().min(1),
 sectionLabel: z.string().min(1),
 numberLabel: z.string().min(1),
 source: ExamSourceTagSchema,
 direction: TranslationDirectionSchema,
 grammarHint: z.string(),
 prompt: z.string().min(1),
 answer: z.string().min(1),
 teacherModelZh: z.string(),
 altAnswer: z.string(),
 highlightTerms: z.array(z.string()),
 notes: z.array(z.string()),
});
export type TranslationSentence = z.infer<typeof TranslationSentenceSchema>;

export const TranslationParagraphSchema = z.object({
 id: z.string().min(1),
 lessonKey: z.string().min(1),
 lessonLabel: z.string().min(1),
 lessonTitleZh: z.string().min(1),
 numberLabel: z.string().min(1),
 vocabList: z.array(z.string().min(1)),
 promptVi: z.string().min(1),
 answerZh: z.string().min(1),
 altZh: z.string(),
 notes: z.array(z.string()),
});
export type TranslationParagraph = z.infer<typeof TranslationParagraphSchema>;

export const TranslationDatasetSchema = z.object({
 sentences: z.array(TranslationSentenceSchema).min(1),
 paragraphs: z.array(TranslationParagraphSchema).min(1),
});
export type TranslationDataset = z.infer<typeof TranslationDatasetSchema>;

export const ErrorCorrectionItemSchema = z.object({
 id: z.string().min(1),
 lessonKey: z.string().min(1),
 lessonLabel: z.string().min(1),
 source: ExamSourceTagSchema,
 grammarTag: z.string().min(1),
 plainOriginal: z.string().min(1),
 originalWithErrorTag: z.string().min(1),
 errorHint: z.string().min(1),
 correctedWithKwTag: z.string().min(1),
 plainCorrected: z.string().min(1),
 viMeaning: z.string().min(1),
 explanation: z.string().min(1),
});
export type ErrorCorrectionItem = z.infer<typeof ErrorCorrectionItemSchema>;

export const ErrorCorrectionDatasetSchema = z.object({
 items: z.array(ErrorCorrectionItemSchema).min(1),
});
export type ErrorCorrectionDataset = z.infer<typeof ErrorCorrectionDatasetSchema>;

export const WordOrderItemSchema = z.object({
 id: z.string().min(1),
 lessonKey: z.string().min(1),
 lessonLabel: z.string().min(1),
 lessonTitleZh: z.string().min(1),
 section: z.string().min(1),
 tag: z.string().min(1),
 source: ExamSourceTagSchema,
 orderedChunks: z.array(z.string().min(1)).min(2),
 scrambledChunks: z.array(z.string().min(1)).min(2),
 answer: z.string().min(1),
 altAnswers: z.array(z.string().min(1)),
 highlightTerms: z.array(z.string().min(1)),
 viMeaning: z.string().min(1),
 structureTip: z.string().min(1),
});
export type WordOrderItem = z.infer<typeof WordOrderItemSchema>;

export const WordOrderDatasetSchema = z.object({
 items: z.array(WordOrderItemSchema).min(1),
});
export type WordOrderDataset = z.infer<typeof WordOrderDatasetSchema>;

export const ChoiceLetterSchema = z.enum(["A", "B", "C", "D"]);
export type ChoiceLetter = z.infer<typeof ChoiceLetterSchema>;

export const PositionChoiceItemSchema = z.object({
 id: z.string().min(1),
 lessonKey: z.string().min(1),
 lessonLabel: z.string().min(1),
 source: ExamSourceTagSchema,
 sentence: z.string().min(1),
 word: z.string().min(1),
 answer: ChoiceLetterSchema,
 completedSentence: z.string().min(1),
 viMeaning: z.string().min(1),
 explanation: z.string().min(1),
});
export type PositionChoiceItem = z.infer<typeof PositionChoiceItemSchema>;

export const PosChoiceOptionSchema = z.object({
 letter: ChoiceLetterSchema,
 label: z.string().min(1),
});
export type PosChoiceOption = z.infer<typeof PosChoiceOptionSchema>;

export const PosChoiceItemSchema = z.object({
 id: z.string().min(1),
 sentence: z.string().min(1),
 targetWord: z.string().min(1),
 options: z.array(PosChoiceOptionSchema).length(4),
 answer: ChoiceLetterSchema,
 answerLabel: z.string().min(1),
 viMeaning: z.string().min(1),
 explanation: z.string().min(1),
});
export type PosChoiceItem = z.infer<typeof PosChoiceItemSchema>;

export const GrammarDrillsDatasetSchema = z.object({
 positionChoices: z.array(PositionChoiceItemSchema).min(1),
 posChoices: z.array(PosChoiceItemSchema).min(1),
});
export type GrammarDrillsDataset = z.infer<typeof GrammarDrillsDatasetSchema>;

export const ExamHubDatasetSchema = z.object({
 translation: TranslationDatasetSchema,
 errorCorrection: ErrorCorrectionDatasetSchema,
 wordOrder: WordOrderDatasetSchema,
 grammarDrills: GrammarDrillsDatasetSchema,
});
export type ExamHubDataset = z.infer<typeof ExamHubDatasetSchema>;
