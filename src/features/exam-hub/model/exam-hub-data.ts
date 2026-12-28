import errorCorrectionRaw from "../data/error-correction-data.json";
import grammarDrillsRaw from "../data/grammar-drills-data.json";
import translationRaw from "../data/translation-data.json";
import wordOrderRaw from "../data/word-order-data.json";
import {
 type ErrorCorrectionItem,
 type ExamHubDataset,
 ExamHubDatasetSchema,
 type PositionChoiceItem,
 type PosChoiceItem,
 type TranslationDataset,
 TranslationDatasetSchema,
 type TranslationParagraph,
 type TranslationSentence,
 type WordOrderItem,
} from "./exam-hub.schema";

export type ExamHubInitialPayload = {
 translation: TranslationDataset;
 counts: {
  errorCorrection: number;
  wordOrder: number;
  grammarDrills: number;
 };
};

let cachedDataset: ExamHubDataset | undefined;
let cachedInitialPayload: ExamHubInitialPayload | undefined;

export function getExamHubDataset(): ExamHubDataset {
 if (!cachedDataset) {
  cachedDataset = ExamHubDatasetSchema.parse({
   translation: translationRaw,
   errorCorrection: errorCorrectionRaw,
   wordOrder: wordOrderRaw,
   grammarDrills: grammarDrillsRaw,
  });
 }
 return cachedDataset;
}

export function getExamHubInitialPayload(): ExamHubInitialPayload {
 if (!cachedInitialPayload) {
  const translation = TranslationDatasetSchema.parse(translationRaw);
  cachedInitialPayload = {
   translation,
   counts: {
    errorCorrection: errorCorrectionRaw.items.length,
    wordOrder: wordOrderRaw.items.length,
    grammarDrills: grammarDrillsRaw.positionChoices.length + grammarDrillsRaw.posChoices.length,
   },
  };
 }
 return cachedInitialPayload;
}

export function stripInlineExamTags(text: string): string {
 return text.replace(/<\/?(?:red|kw|err)>/g, "");
}

export function normalizeMandarinAnswer(text: string): string {
 return stripInlineExamTags(text)
  .replace(/[。！？!?.,，；;、：“”‘’"'（）()\s]/g, "")
  .trim();
}

export function isErrorCorrectionCorrect(draft: string, item: ErrorCorrectionItem): boolean {
 return normalizeMandarinAnswer(draft) === normalizeMandarinAnswer(item.plainCorrected);
}

export function isWordOrderAnswerCorrect(
 selectedChunks: readonly string[],
 item: WordOrderItem,
): boolean {
 const assembled = normalizeMandarinAnswer(selectedChunks.join(""));
 if (assembled.length === 0) {
  return false;
 }
 if (assembled === normalizeMandarinAnswer(item.answer)) {
  return true;
 }
 return item.altAnswers.some((alt) => normalizeMandarinAnswer(alt) === assembled);
}

function matchesQuery(fields: readonly string[], rawQuery: string): boolean {
 const query = rawQuery.trim().toLowerCase();
 if (query.length === 0) {
  return true;
 }
 return fields.some((field) => stripInlineExamTags(field).toLowerCase().includes(query));
}

export interface ExamFilterCriteria {
 lessonKey: string;
 source: string;
 query: string;
}

export function filterTranslationSentences(
 sentences: readonly TranslationSentence[],
 criteria: ExamFilterCriteria,
): TranslationSentence[] {
 return sentences.filter((item) => {
  if (criteria.lessonKey !== "all" && item.lessonKey !== criteria.lessonKey) {
   return false;
  }
  if (criteria.source !== "all" && item.source !== criteria.source) {
   return false;
  }
  return matchesQuery(
   [
    item.lessonLabel,
    item.sectionLabel,
    item.grammarHint,
    item.prompt,
    item.answer,
    item.teacherModelZh,
    item.altAnswer,
    ...item.notes,
   ],
   criteria.query,
  );
 });
}

export function filterTranslationParagraphs(
 paragraphs: readonly TranslationParagraph[],
 criteria: ExamFilterCriteria,
): TranslationParagraph[] {
 return paragraphs.filter((item) => {
  if (criteria.lessonKey !== "all" && item.lessonKey !== criteria.lessonKey) {
   return false;
  }
  return matchesQuery(
   [
    item.lessonLabel,
    item.lessonTitleZh,
    ...item.vocabList,
    item.promptVi,
    item.answerZh,
    item.altZh,
    ...item.notes,
   ],
   criteria.query,
  );
 });
}

export function filterErrorCorrectionItems(
 items: readonly ErrorCorrectionItem[],
 criteria: ExamFilterCriteria,
): ErrorCorrectionItem[] {
 return items.filter((item) => {
  if (criteria.lessonKey !== "all" && item.lessonKey !== criteria.lessonKey) {
   return false;
  }
  if (criteria.source !== "all" && item.source !== criteria.source) {
   return false;
  }
  return matchesQuery(
   [
    item.lessonLabel,
    item.grammarTag,
    item.plainOriginal,
    item.plainCorrected,
    item.errorHint,
    item.viMeaning,
    item.explanation,
   ],
   criteria.query,
  );
 });
}

export function filterWordOrderItems(
 items: readonly WordOrderItem[],
 criteria: ExamFilterCriteria,
): WordOrderItem[] {
 return items.filter((item) => {
  if (criteria.lessonKey !== "all" && item.lessonKey !== criteria.lessonKey) {
   return false;
  }
  if (criteria.source !== "all" && item.source !== criteria.source) {
   return false;
  }
  return matchesQuery(
   [
    item.lessonLabel,
    item.section,
    item.tag,
    item.answer,
    ...item.altAnswers,
    ...item.highlightTerms,
    item.viMeaning,
    item.structureTip,
   ],
   criteria.query,
  );
 });
}

export function filterPositionChoiceItems(
 items: readonly PositionChoiceItem[],
 criteria: ExamFilterCriteria,
): PositionChoiceItem[] {
 return items.filter((item) => {
  if (criteria.lessonKey !== "all" && item.lessonKey !== criteria.lessonKey) {
   return false;
  }
  if (criteria.source !== "all" && item.source !== criteria.source) {
   return false;
  }
  return matchesQuery(
   [
    item.lessonLabel,
    item.word,
    item.sentence,
    item.completedSentence,
    item.viMeaning,
    item.explanation,
   ],
   criteria.query,
  );
 });
}

export function filterPosChoiceItems(
 items: readonly PosChoiceItem[],
 query: string,
): PosChoiceItem[] {
 return items.filter((item) =>
  matchesQuery(
   [item.sentence, item.targetWord, item.answerLabel, item.viMeaning, item.explanation],
   query,
  ),
 );
}
