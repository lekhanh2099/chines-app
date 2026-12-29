import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AmbientPipExerciseRunner } from "./AmbientPipExerciseRunner";
import { CONTEXTUAL_PIP_PRACTICE_SCOPE } from "./pip-exercise-utils";
import {
 adaptAllLessonExercises,
 adaptTextbookPracticeToUniversal,
} from "@/features/hanzihome/components/practice/universal-exercise-adapter";
import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";

vi.mock("@/features/speech/MandarinTtsProvider", () => ({
 useMandarinTtsControls: () => ({
  isSpeaking: false,
  isLoading: false,
  speakingRequestText: null,
  speakSequence: vi.fn(),
  stop: vi.fn(),
 }),
}));

describe("AmbientPipExerciseRunner", () => {
 const lesson = getTextbookLesson("nhip-cau", 5);
 if (!lesson) throw new Error("Lesson not found");
 const practiceBlocks = lesson.sections
  .filter((sec) => sec.category === "practice")
  .flatMap((sec) => sec.blocks);
 const practiceItems = adaptTextbookPracticeToUniversal(practiceBlocks);

 it("renders the first exercise question in compact layout", () => {
  const html = renderToStaticMarkup(
   createElement(AmbientPipExerciseRunner, {
    items: practiceItems,
    lessonTitle: "BÀI 5: Bài tập",
   }),
  );

  expect(html).toContain(`Câu 1/${practiceItems.length}`);
  expect(html).toContain("Kiểm tra");
  expect(html).toContain('aria-label="Bật xáo trộn câu hỏi"');
  expect(html).toContain('aria-label="Câu tiếp theo"');
 });

 it("renders floating in app container when requested", () => {
  const html = renderToStaticMarkup(
   createElement(AmbientPipExerciseRunner, {
    items: practiceItems,
    isFloatingInApp: true,
   }),
  );

  expect(html).toContain("fixed bottom-5 right-5");
 });

 it("shows hint before submit, avoids duplicating inline cloze sentence, and scopes contextual drills", () => {
  const lesson11 = getTextbookLesson("nhip-cau", 11);
  if (!lesson11) throw new Error("Lesson 11 not found");
  const allItems = adaptAllLessonExercises(lesson11);
  const vocabCount = allItems.filter((item) => item.category === "vocab_cloze").length;

  const html = renderToStaticMarkup(
   createElement(AmbientPipExerciseRunner, {
    items: allItems,
    initialPracticeScope: CONTEXTUAL_PIP_PRACTICE_SCOPE,
   }),
  );

  expect(html).toContain(`Câu 1/${vocabCount}`);
  expect(html).toContain(`Ngữ cảnh (${vocabCount})`);
  expect(html).toContain(`Tất cả (${allItems.length})`);
  expect(html).toContain("Gợi ý:");
  // Inline cloze sentence appears once (inside ClozeInteractionView), not duplicated as prompt text
  const firstCloze = allItems.find((item) => item.category === "vocab_cloze");
  const preText =
   firstCloze?.interaction.type === "cloze" ? (firstCloze.interaction.preText ?? "") : "";
  expect(preText.length).toBeGreaterThan(0);
  expect(html.split(preText).length - 1).toBe(1);
 });
});
