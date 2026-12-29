import { describe, expect, it } from "vitest";
import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";
import {
 ALL_PIP_PRACTICE_SCOPE,
 CONTEXTUAL_PIP_PRACTICE_SCOPE,
 TEXTBOOK_PIP_PRACTICE_SCOPE,
 filterPipPracticeItems,
 getTargetAnswer,
 pipPracticeScopeOptions,
 resolvePipPracticeScope,
} from "./pip-exercise-utils";

function exerciseItem(
 interaction: UniversalExerciseItem["interaction"],
 category: UniversalExerciseItem["category"] = "custom",
 id = "q1",
): UniversalExerciseItem {
 return { id, category, prompt: "Prompt", interaction };
}

describe("getTargetAnswer", () => {
 it("returns the expected cloze answer", () => {
  expect(getTargetAnswer(exerciseItem({ type: "cloze", expectedAnswer: "你好" }))).toBe("你好");
 });

 it("labels the correct choice, falling back to the bare key", () => {
  const options = [
   { key: "A", label: "苹果" },
   { key: "B", label: "香蕉" },
  ];
  expect(getTargetAnswer(exerciseItem({ type: "choice", options, correctKey: "B" }))).toBe(
   "B. 香蕉",
  );
  expect(getTargetAnswer(exerciseItem({ type: "choice", options, correctKey: "C" }))).toBe("C");
 });

 it("joins the reorder sequence with spaces", () => {
  expect(
   getTargetAnswer(
    exerciseItem({ type: "reorder", tokens: ["好", "你"], correctOrder: ["你", "好"] }),
   ),
  ).toBe("你 好");
 });

 it("returns the suggested open answer", () => {
  expect(getTargetAnswer(exerciseItem({ type: "open", suggestedAnswer: "我很好" }))).toBe("我很好");
 });
});

describe("PiP exercise scope filtering", () => {
 const vocabItem = exerciseItem({ type: "cloze", expectedAnswer: "篮子" }, "vocab_cloze", "v1");
 const textbookItem = exerciseItem(
  { type: "cloze", expectedAnswer: "检验" },
  "practice_cloze",
  "p1",
 );

 it("returns scope options only when a deck mixes contextual and textbook exercises", () => {
  expect(pipPracticeScopeOptions([vocabItem])).toEqual([]);
  expect(pipPracticeScopeOptions([textbookItem])).toEqual([]);
  expect(pipPracticeScopeOptions([vocabItem, textbookItem])).toEqual([
   { id: CONTEXTUAL_PIP_PRACTICE_SCOPE, label: "Ngữ cảnh", count: 1 },
   { id: TEXTBOOK_PIP_PRACTICE_SCOPE, label: "Giáo trình", count: 1 },
   { id: ALL_PIP_PRACTICE_SCOPE, label: "Tất cả", count: 2 },
  ]);
 });

 it("resolves and filters items for contextual, textbook, and all scopes", () => {
  const options = pipPracticeScopeOptions([vocabItem, textbookItem]);
  expect(resolvePipPracticeScope(CONTEXTUAL_PIP_PRACTICE_SCOPE, options)).toBe(
   CONTEXTUAL_PIP_PRACTICE_SCOPE,
  );
  expect(resolvePipPracticeScope("unknown", options)).toBe(ALL_PIP_PRACTICE_SCOPE);
  expect(filterPipPracticeItems([vocabItem, textbookItem], CONTEXTUAL_PIP_PRACTICE_SCOPE)).toEqual([
   vocabItem,
  ]);
  expect(filterPipPracticeItems([vocabItem, textbookItem], TEXTBOOK_PIP_PRACTICE_SCOPE)).toEqual([
   textbookItem,
  ]);
  expect(filterPipPracticeItems([vocabItem, textbookItem], ALL_PIP_PRACTICE_SCOPE)).toEqual([
   vocabItem,
   textbookItem,
  ]);
 });
});
