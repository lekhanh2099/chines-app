import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const results = vi.hoisted(() => ({ answers: new Map() }));

vi.mock("./LessonExerciseResults", () => ({
 useLessonExerciseResults: () => ({
  status: "ready",
  waitingCount: 0,
  answers: results.answers,
  record: vi.fn(),
 }),
}));
vi.mock("./BusinessChineseText", () => ({
 BusinessChineseText: ({ text }: { text: string }) => <span>{text}</span>,
 SpeakableBusinessChineseText: ({ text }: { text: string }) => <span>{text}</span>,
}));

import { DEFAULT_LESSON_DISPLAY_MODE } from "@/features/hanzihome/components/lesson-overview/types";
import { previousAnswersStore } from "@/features/hanzihome/practice/saved-answers/previous-answers-store";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { loadAppMessages } from "@/i18n/messages";
import { BusinessChineseExercise } from "./BusinessChineseExercise";
import { answerableExerciseIds } from "./textbook-exercises";

type LessonSection = TextbookLesson["sections"][number];
const exercise = (id: string, text: string): LessonSection["blocks"][number] => ({
 id,
 type: "paragraph",
 text,
 rows: [],
});
const choice = exercise("choice", "1. 到底\nA. 到最底下\nB. 最后\nC. 到终点\nD. 最下面 → B. 最后");
const blank = exercise("blank", "我们____合作。 → 长期 (lâu dài)");
const reorder = exercise("reorder", "这么 / 你 / 呢 / 何必 / 计较 → 你何必这么计较呢？");
const question = exercise("question", "你为什么学习汉语？ → 因为我喜欢中国。");
const messages = await loadAppMessages("vi");

function renderExercise(block: LessonSection["blocks"][number], savedText = "", score = 0) {
 results.answers = new Map(
  savedText
   ? [
      [
       block.id,
       {
        answer: { text: savedText },
        score,
        created_at: "2026-12-27T03:00:00+00:00",
        attempt_count: 1,
       },
      ],
     ]
   : [],
 );
 return renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   <BusinessChineseExercise
    block={block}
    displayMode={DEFAULT_LESSON_DISPLAY_MODE}
    speakable={false}
   />
  </NextIntlClientProvider>,
 );
}

/** The labels of the pressed buttons. */
const pressed = (markup: string) =>
 [...markup.matchAll(/aria-pressed="true"[^>]*>([^<]*)</gu)].map(([, label]) => label);

describe("BusinessChineseExercise", () => {
 beforeEach(() => previousAnswersStore.actions.setShown(true));

 it("opens with the option that was chosen and its result, without showing the key", () => {
  const markup = renderExercise(choice, "A");
  expect(pressed(markup)).toEqual(["A."]);
  expect(markup).toContain("Lần trước, 27/12: chưa đúng");
  expect(markup).not.toContain('role="status"');
  expect(markup).not.toContain("Lần trước, 27/12: đúng");
 });

 it("fills in a typed answer", () => {
  expect(renderExercise(blank, "长期", 1)).toContain('value="长期"');
 });

 it("marks the words that make up the saved sentence", () => {
  const words = ["这么", "你", "呢", "何必", "计较"];
  expect(pressed(renderExercise(reorder, "你何必这么计较呢", 1))).toEqual(words);
  expect(pressed(renderExercise(reorder, "你计较呢"))).toEqual(["你", "呢", "计较"]);
 });

 it("is blank before the first answer and while the learner hides the earlier ones", () => {
  const untouched = renderExercise(choice);
  expect(pressed(untouched)).toEqual([]);
  previousAnswersStore.actions.setShown(false);
  expect(renderExercise(choice, "A")).toBe(untouched);
 });
});

describe("answerableExerciseIds", () => {
 it("names the exercises with an answer field on the page, not the ones that only show their key", () => {
  const section: LessonSection = {
   id: "practice",
   title: "Bài tập",
   category: "practice",
   blocks: [choice, blank, reorder, question, exercise("instruction", "选择正确答案。")],
  };
  expect([...answerableExerciseIds([section], [])]).toEqual(["choice", "blank", "reorder"]);
  expect(answerableExerciseIds([{ ...section, category: "text" }], []).size).toBe(0);
 });
});
