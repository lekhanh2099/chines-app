import type { JsonFieldValue } from "@/types/json";
import type { JsonObject } from "@/types/json";

import { answerToString, arrayValue, asRecord, nonEmptyStrings, stringValue } from "../utils";

export function promptToString(value: JsonFieldValue): string {
 if (typeof value === "string") return value.trim();
 if (Array.isArray(value)) return nonEmptyStrings(value).join(" / ");

 const record = asRecord(value);

 return (
  stringValue(record, "zh") ||
  stringValue(record, "vi") ||
  stringValue(record, "text") ||
  stringValue(record, "prompt") ||
  stringValue(record, "question")
 );
}

export function objectText(value: JsonFieldValue, keys: string[]) {
 const record = asRecord(value);

 for (const key of keys) {
  const text = stringValue(record, key);
  if (text) return text;
 }

 return "";
}

export function formatAnswer(value: JsonFieldValue): string {
 if (typeof value === "boolean") return value ? "Đúng" : "Sai";
 const record = asRecord(value);
 const recordAnswer =
  stringValue(record, "answer") ||
  stringValue(record, "answer_zh") ||
  stringValue(record, "correct") ||
  stringValue(record, "correct_sentence") ||
  stringValue(record, "sample_answer") ||
  stringValue(record, "suggested_answer") ||
  stringValue(record, "value") ||
  stringValue(record, "text") ||
  stringValue(record, "zh");

 if (recordAnswer) return recordAnswer;

 return answerToString(value);
}

const BLANK_RUN_PATTERN = /[_＿]{2,}|-{3,}|—{2,}|…{2,}|\.\.\.+/;
const PUNCTUATION_PATTERN = /[。！？!?.,，；;]/;
const TRAILING_PUNCTUATION_PATTERN = /[。！？!?.,，；;]+$/;

export function fillQuestionBlank(title: string, answer: string): string {
 if (!title || !answer || !BLANK_RUN_PATTERN.test(title)) return "";

 return title.replace(BLANK_RUN_PATTERN, (blank, offset: number, source: string) => {
  const nextCharacter = source[offset + blank.length] ?? "";
  const inlineAnswer = PUNCTUATION_PATTERN.test(nextCharacter)
   ? answer.replace(TRAILING_PUNCTUATION_PATTERN, "")
   : answer;

  return inlineAnswer;
 });
}

export function firstTextByKeys(record: JsonObject, keys: string[]) {
 for (const key of keys) {
  const text = stringValue(record, key);
  if (text) return text;
 }

 return "";
}

export function hasExercisePassagePayload(record: JsonObject) {
 const directPassage = record.passage;
 const hasDirectPassage =
  Boolean(answerToString(directPassage)) || Object.keys(asRecord(directPassage)).length > 0;

 return (
  hasDirectPassage ||
  arrayValue(record, "paragraphs").length > 0 ||
  arrayValue(record, "segments").length > 0 ||
  ["text_with_blanks", "passage_with_blanks", "passage_blanked", "cloze_text", "passage_text"].some(
   (key) => Boolean(stringValue(record, key)),
  )
 );
}

export function answerFromRecord(record: JsonObject) {
 const answerRecord = asRecord(record.answer);
 const acceptableAnswers = nonEmptyStrings(arrayValue(record, "acceptable_answers"));
 const givenWords = [
  stringValue(record, "given"),
  stringValue(record, "given_word"),
  ...nonEmptyStrings(arrayValue(record, "given_words")),
 ].filter(Boolean);

 return (
  stringValue(record, "sample_answer") ||
  stringValue(record, "sample_answer_zh") ||
  stringValue(record, "suggested_answer") ||
  stringValue(record, "suggested_answer_zh") ||
  stringValue(record, "answer_sample") ||
  stringValue(record, "full_answer") ||
  stringValue(record, "correct") ||
  stringValue(record, "correct_sentence") ||
  formatAnswer(record.answer) ||
  stringValue(answerRecord, "zh") ||
  stringValue(answerRecord, "vi") ||
  stringValue(record, "correct_answer_label") ||
  acceptableAnswers.join(" / ") ||
  (givenWords.length > 0 ? `Từ cho sẵn: ${givenWords.join(" / ")}` : "")
 );
}

export function promptFromQuestionRecord(record: JsonObject) {
 const nestedQuestion = asRecord(record.question);
 const statement = asRecord(record.statement);
 const givenWords = [
  stringValue(record, "given"),
  stringValue(record, "given_word"),
  ...nonEmptyStrings(arrayValue(record, "given_words")),
 ].filter(Boolean);
 const prompt =
  promptToString(record.prompt) ||
  stringValue(record, "prompt") ||
  stringValue(record, "prompt_zh") ||
  stringValue(record, "wrong") ||
  stringValue(record, "wrong_sentence") ||
  stringValue(record, "response_prompt") ||
  stringValue(record, "question") ||
  stringValue(nestedQuestion, "zh") ||
  stringValue(nestedQuestion, "vi") ||
  stringValue(statement, "zh") ||
  stringValue(statement, "vi") ||
  stringValue(record, "text");

 if (prompt && givenWords.length > 0) {
  return `${prompt}（${givenWords.join(" / ")}）`;
 }

 return prompt || "Câu hỏi";
}
