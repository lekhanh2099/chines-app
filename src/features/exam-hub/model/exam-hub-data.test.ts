import { describe, expect, it } from "vitest";

import {
 filterErrorCorrectionItems,
 filterPosChoiceItems,
 filterPositionChoiceItems,
 filterTranslationParagraphs,
 filterTranslationSentences,
 filterWordOrderItems,
 getExamHubDataset,
 isWordOrderAnswerCorrect,
 normalizeMandarinAnswer,
 stripInlineExamTags,
} from "./exam-hub-data";
import {
 evaluateRequiredVocabDraft,
 evaluateTranslationSentenceDraft,
 extractExpectedKeywords,
 isTranslationParagraphCorrect,
 isTranslationSentenceCorrect,
} from "./useExamPracticeSession";

function hasBalancedExamTags(text: string): boolean {
 const stack: string[] = [];
 const regex = /<(\/?)(red|kw|err)>/g;
 let match = regex.exec(text);
 while (match !== null) {
  const isClosing = match[1] === "/";
  const tag = match[2];
  if (!isClosing) {
   stack.push(tag);
  } else {
   const last = stack.pop();
   if (last !== tag) {
    return false;
   }
  }
  match = regex.exec(text);
 }
 if (stack.length > 0) {
  return false;
 }
 return !/<[^>]+>/.test(stripInlineExamTags(text));
}

function canBuildFromChunks(target: string, chunks: readonly string[]): boolean {
 const counts = new Map<string, number>();
 for (const chunk of chunks) {
  counts.set(chunk, (counts.get(chunk) ?? 0) + 1);
 }

 function dfs(position: number): boolean {
  if (position === target.length) {
   for (const remaining of counts.values()) {
    if (remaining !== 0) {
     return false;
    }
   }
   return true;
  }

  for (const [chunk, remaining] of counts.entries()) {
   if (remaining > 0 && target.startsWith(chunk, position)) {
    counts.set(chunk, remaining - 1);
    if (dfs(position + chunk.length)) {
     return true;
    }
    counts.set(chunk, remaining);
   }
  }

  return false;
 }

 return dfs(0);
}

describe("exam-hub static datasets and helpers", () => {
 const dataset = getExamHubDataset();

 it("loads exact verified item counts across all modules", () => {
  expect(dataset.translation.sentences).toHaveLength(101);
  expect(dataset.translation.paragraphs).toHaveLength(21);
  expect(dataset.errorCorrection.items).toHaveLength(40);
  expect(dataset.wordOrder.items).toHaveLength(90);
  expect(dataset.grammarDrills.positionChoices).toHaveLength(24);
  expect(dataset.grammarDrills.posChoices).toHaveLength(20);
 });

 it("contains zero duplicate IDs and zero duplicate translation prompts", () => {
  const allIdGroups = [
   dataset.translation.sentences.map((item) => item.id),
   dataset.translation.paragraphs.map((item) => item.id),
   dataset.errorCorrection.items.map((item) => item.id),
   dataset.wordOrder.items.map((item) => item.id),
   dataset.grammarDrills.positionChoices.map((item) => item.id),
   dataset.grammarDrills.posChoices.map((item) => item.id),
  ];

  for (const ids of allIdGroups) {
   expect(new Set(ids).size).toBe(ids.length);
  }

  const prompts = dataset.translation.sentences.map((item) =>
   stripInlineExamTags(item.prompt).trim(),
  );
  expect(new Set(prompts).size).toBe(prompts.length);
 });

 it("maintains balanced inline highlight tags and excludes pedantic source-typo notes", () => {
  const serialized = JSON.stringify(dataset).toLowerCase();
  for (const forbidden of ["lỗi gõ", "typo", "bị khuyết", "đề gốc", "bản gốc"]) {
   expect(serialized).not.toContain(forbidden);
  }

  for (const sentence of dataset.translation.sentences) {
   expect(hasBalancedExamTags(sentence.prompt)).toBe(true);
   expect(hasBalancedExamTags(sentence.answer)).toBe(true);
   expect(hasBalancedExamTags(sentence.teacherModelZh)).toBe(true);
   expect(hasBalancedExamTags(sentence.altAnswer)).toBe(true);
   for (const note of sentence.notes) {
    expect(hasBalancedExamTags(note)).toBe(true);
   }
  }

  for (const paragraph of dataset.translation.paragraphs) {
   expect(hasBalancedExamTags(paragraph.promptVi)).toBe(true);
   expect(hasBalancedExamTags(paragraph.answerZh)).toBe(true);
   expect(hasBalancedExamTags(paragraph.altZh)).toBe(true);
   for (const note of paragraph.notes) {
    expect(hasBalancedExamTags(note)).toBe(true);
   }
  }

  for (const item of dataset.errorCorrection.items) {
   expect(hasBalancedExamTags(item.originalWithErrorTag)).toBe(true);
   expect(hasBalancedExamTags(item.correctedWithKwTag)).toBe(true);
   expect(item.originalWithErrorTag).toContain("<err>");
   expect(item.correctedWithKwTag).toContain("<kw>");
   expect(stripInlineExamTags(item.originalWithErrorTag)).toBe(item.plainOriginal);
   expect(stripInlineExamTags(item.correctedWithKwTag)).toBe(item.plainCorrected);
   expect(item.plainOriginal).not.toBe(item.plainCorrected);
  }
 });

 it("verifies mathematical chunk integrity for all 90 word-order items", () => {
  for (const item of dataset.wordOrder.items) {
   expect(item.orderedChunks.join("")).toBe(item.answer);
   expect([...item.orderedChunks].toSorted()).toEqual([...item.scrambledChunks].toSorted());
   expect(isWordOrderAnswerCorrect(item.orderedChunks, item)).toBe(true);

   const normalizedChunks = item.orderedChunks
    .map((chunk) => normalizeMandarinAnswer(chunk))
    .filter((chunk) => chunk.length > 0);
   for (const alt of item.altAnswers) {
    expect(canBuildFromChunks(normalizeMandarinAnswer(alt), normalizedChunks)).toBe(true);
   }
  }
 });

 it("verifies position-choice markers and verbatim POS target words", () => {
  for (const item of dataset.grammarDrills.positionChoices) {
   expect(item.sentence).toContain("A");
   expect(item.sentence).toContain("B");
   expect(item.sentence).toContain("C");
   expect(item.sentence).toContain("D");
   expect(item.completedSentence).toContain(item.word);
  }

  for (const item of dataset.grammarDrills.posChoices) {
   expect(item.sentence).toContain(item.targetWord);
   expect(item.options.map((opt) => opt.letter)).toEqual(["A", "B", "C", "D"]);
  }
 });

 it("filters each module accurately by lesson, source, and keyword", () => {
  const teacherMinhL1 = filterTranslationSentences(dataset.translation.sentences, {
   lessonKey: "bai-1",
   source: "thay-minh",
   query: "",
  });
  expect(teacherMinhL1).toHaveLength(12);
  expect(teacherMinhL1.some((item) => item.teacherModelZh.length > 0)).toBe(true);

  const l9Paragraphs = filterTranslationParagraphs(dataset.translation.paragraphs, {
   lessonKey: "bai-9",
   source: "all",
   query: "",
  });
  expect(l9Paragraphs).toHaveLength(3);

  const reviewErrors = filterErrorCorrectionItems(dataset.errorCorrection.items, {
   lessonKey: "on-tap-1-6",
   source: "review-1-6",
   query: "",
  });
  expect(reviewErrors).toHaveLength(7);

  const l3WordOrder = filterWordOrderItems(dataset.wordOrder.items, {
   lessonKey: "bai-3",
   source: "all",
   query: "",
  });
  expect(l3WordOrder).toHaveLength(18);

  const reviewPosition = filterPositionChoiceItems(dataset.grammarDrills.positionChoices, {
   lessonKey: "on-tap-1-6",
   source: "review-1-6",
   query: "",
  });
  expect(reviewPosition).toHaveLength(6);

  const firstPosTarget = dataset.grammarDrills.posChoices[0]?.targetWord ?? "";
  const posQuery = filterPosChoiceItems(dataset.grammarDrills.posChoices, firstPosTarget);
  expect(posQuery.length).toBeGreaterThan(0);
 });

 it("evaluates translation drafts and required vocabulary hits accurately", () => {
  const firstSentence = dataset.translation.sentences[0];
  expect(firstSentence).toBeDefined();
  if (!firstSentence) return;

  const keywords = extractExpectedKeywords(firstSentence.answer, firstSentence.highlightTerms);
  expect(keywords).toContain("轻易");

  const exact = evaluateTranslationSentenceDraft(
   stripInlineExamTags(firstSentence.answer),
   firstSentence,
  );
  expect(exact.isExactMatch).toBe(true);
  expect(exact.missingKeywords).toEqual([]);

  const keywordOnly = evaluateTranslationSentenceDraft("我们不要轻易放弃。", firstSentence);
  expect(keywordOnly.isExactMatch).toBe(false);
  expect(keywordOnly.matchedKeywords).toContain("轻易");

  const vocabEval = evaluateRequiredVocabDraft("我们救助了贫困地区的孩子。", [
   "救助",
   "贫困",
   "报答",
  ]);
  expect(vocabEval.matched).toEqual(["救助", "贫困"]);
  expect(vocabEval.missing).toEqual(["报答"]);
 });

 it("counts a translation as right once it has every keyword", () => {
  for (const sentence of dataset.translation.sentences) {
   expect(isTranslationSentenceCorrect(stripInlineExamTags(sentence.answer), sentence)).toBe(true);
   expect(isTranslationSentenceCorrect("我不知道。", sentence)).toBe(false);
  }
  for (const paragraph of dataset.translation.paragraphs) {
   const words = paragraph.vocabList;
   expect(isTranslationParagraphCorrect(words.join("，"), paragraph)).toBe(words.length > 0);
   expect(isTranslationParagraphCorrect(words.slice(1).join("，"), paragraph)).toBe(false);
  }
 });
});
