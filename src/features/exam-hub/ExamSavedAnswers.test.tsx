import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const learner = "98321546-f73c-44d9-8077-25ff5a563c79";
vi.mock("@/components/providers/QueryProvider", () => ({
 useOptionalClientSession: () => ({ userId: learner, isResolved: true }),
}));
vi.mock("@/features/speech/MandarinTtsProvider", async (importOriginal) => ({
 ...(await importOriginal<typeof import("@/features/speech/MandarinTtsProvider")>()),
 useOptionalMandarinTtsControls: () => null,
}));

import { previousAnswersStore } from "@/features/hanzihome/practice/saved-answers/previous-answers-store";
import type { LatestAttempts } from "@/features/hanzihome/practice/saved-answers/saved-answers";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import { loadAppMessages } from "@/i18n/messages";
import { ErrorCorrectionPanel } from "./components/ErrorCorrectionPanel";
import { GrammarDrillPanel } from "./components/GrammarDrillPanel";
import { TranslationReviewPanel } from "./components/TranslationReviewPanel";
import { WordOrderPanel } from "./components/WordOrderPanel";
import { getExamHubDataset, isErrorCorrectionCorrect } from "./model/exam-hub-data";
import { ExamStudyModeSchema } from "./model/exam-hub.schema";

const { translation, errorCorrection, wordOrder, grammarDrills } = getExamHubDataset();
const messages = await loadAppMessages("vi");
const contentIds = ["exam-hub:nhip-cau-tc1"];
const panelProps = {
 mode: ExamStudyModeSchema.enum.practice,
 onModeChange: vi.fn(),
 showExplanations: true,
 onShowExplanationsChange: vi.fn(),
};

/** The markup of a panel for a learner whose saved answers are `texts`, by item id. */
function renderWithAnswers(panel: ReactNode, texts: Record<string, string>, score = 1) {
 const client = new QueryClient();
 client.setQueryData<LatestAttempts>(
  hanzihomeQueryKeys.latestPracticeAttempts(learner, "exercise", contentIds),
  {
   surface: "exercise",
   contentIds,
   attempts: Object.entries(texts).map(([itemId, text]) => ({
    id: crypto.randomUUID(),
    content_id: "exam-hub:nhip-cau-tc1",
    direction: itemId,
    answer: { text },
    score,
    created_at: "2026-12-27T03:00:00+00:00",
    attempt_count: 1,
   })),
  },
 );
 return renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   <QueryClientProvider client={client}>{panel}</QueryClientProvider>
  </NextIntlClientProvider>,
 );
}

const [correction] = errorCorrection.items;
const [scrambled] = wordOrder.items;
const [position] = grammarDrills.positionChoices;
const [sentence] = translation.sentences;
if (!correction || !scrambled || !position || !sentence) throw new Error("The exam hub is empty");

describe("saved answers of the exam hub", () => {
 beforeEach(() => previousAnswersStore.actions.setShown(true));

 it("fills in typed answers, in corrections and in translations", () => {
  const corrections = renderWithAnswers(
   <ErrorCorrectionPanel data={errorCorrection} {...panelProps} />,
   { [correction.id]: "我改的句子" },
  );
  expect(corrections).toContain('value="我改的句子"');
  expect(corrections).toContain(`Đã làm 1/${errorCorrection.items.length} câu`);
  expect(corrections).toContain("Lần trước, 27/12: đúng");

  const translations = renderWithAnswers(
   <TranslationReviewPanel data={translation} {...panelProps} />,
   { [sentence.id]: "我翻译的句子" },
   0,
  );
  expect(translations).toContain("我翻译的句子");
  expect(translations).toContain("Lần trước, 27/12: cần xem lại");
  expect(translations).toContain("Làm lại 1 câu cần xem");
 });

 it("puts the pieces of a sentence back in the order they were laid", () => {
  const removable = (markup: string) => markup.match(/aria-label="Bỏ/gu)?.length ?? 0;
  const panel = <WordOrderPanel data={wordOrder} {...panelProps} />;
  expect(removable(renderWithAnswers(panel, {}))).toBe(0);
  expect(removable(renderWithAnswers(panel, { [scrambled.id]: scrambled.answer }))).toBe(
   scrambled.scrambledChunks.length,
  );
 });

 it("marks the option that was chosen", () => {
  const panel = <GrammarDrillPanel data={grammarDrills} {...panelProps} />;
  const pressed = (markup: string) => markup.match(/aria-pressed="true"/gu)?.length ?? 0;
  const before = pressed(renderWithAnswers(panel, {}));
  expect(pressed(renderWithAnswers(panel, { [position.id]: position.answer }))).toBe(before + 1);
 });

 it("shows blank exercises once the learner hides the earlier answers, and still counts them", () => {
  previousAnswersStore.actions.setShown(false);
  const corrections = renderWithAnswers(
   <ErrorCorrectionPanel data={errorCorrection} {...panelProps} />,
   { [correction.id]: "我改的句子" },
  );
  expect(corrections).not.toContain("我改的句子");
  expect(corrections).toContain(`Đã làm 1/${errorCorrection.items.length} câu`);
 });

 it("finds every item by an id of its own", () => {
  const ids = [
   errorCorrection.items,
   wordOrder.items,
   grammarDrills.positionChoices,
   grammarDrills.posChoices,
   translation.sentences,
   translation.paragraphs,
  ].flatMap((items) => items.map(({ id }) => id));
  expect(new Set(ids).size).toBe(ids.length);
 });

 it("accepts a correction whatever its punctuation", () => {
  expect(isErrorCorrectionCorrect(correction.plainCorrected, correction)).toBe(true);
  expect(
   isErrorCorrectionCorrect(correction.plainCorrected.replaceAll("，", " "), correction),
  ).toBe(true);
  expect(isErrorCorrectionCorrect(correction.plainOriginal, correction)).toBe(false);
 });
});
