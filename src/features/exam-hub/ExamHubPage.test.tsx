import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import { appLocales } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";
import { ExamHubPage } from "./ExamHubPage";
import { ErrorCorrectionPanel } from "./components/ErrorCorrectionPanel";
import { ExamPracticeSessionShell } from "./components/ExamPracticeSessionShell";
import { GrammarDrillPanel } from "./components/GrammarDrillPanel";
import { TranslationReviewPanel } from "./components/TranslationReviewPanel";
import { WordOrderPanel } from "./components/WordOrderPanel";
import { getExamHubDataset } from "./model/exam-hub-data";
import { ExamStudyModeSchema } from "./model/exam-hub.schema";

vi.mock("@/features/speech/MandarinTtsProvider", async (importOriginal) => ({
 ...(await importOriginal<typeof import("@/features/speech/MandarinTtsProvider")>()),
 useOptionalMandarinTtsControls: () => ({
  isSpeaking: false,
  isLoading: false,
  speakingRequestText: null,
  speakSequence: vi.fn(),
  stop: vi.fn(),
 }),
 useMandarinTtsControls: () => ({
  isSpeaking: false,
  isLoading: false,
  speakingRequestText: "",
  speakSequence: vi.fn(),
  stop: vi.fn(),
 }),
}));

vi.mock("@/features/hanzihome/components/review/UnifiedVocabStudyHub", () => ({
 UnifiedVocabStudyHub: () => <div data-testid="mock-unified-vocab-hub">Marked Vocab Hub</div>,
}));

function decodeHtmlEntities(html: string): string {
 return html.replaceAll("&amp;", "&");
}

describe("ExamHubPage and panels", () => {
 const dataset = getExamHubDataset();

 it("renders ExamHubPage cleanly with sticky tabs across all configured locales", async () => {
  for (const locale of appLocales) {
   const messages = await loadAppMessages(locale);
   const html = decodeHtmlEntities(
    renderToStaticMarkup(
     <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
      <ExamHubPage dataset={dataset} />
     </NextIntlClientProvider>,
    ),
   );

   expect(html).toContain(messages.ExamHub.header.title);
   expect(html).toContain(messages.ExamHub.tabs.markedVocab);
   expect(html).toContain(messages.ExamHub.tabs.translation);
   expect(html).toContain(messages.ExamHub.tabs.errorCorrection);
   expect(html).toContain(messages.ExamHub.tabs.wordOrder);
   expect(html).toContain(messages.ExamHub.tabs.grammarDrills);
   expect(html).toContain("sticky top-0");
   expect(html).not.toContain("ExamHub.");
  }
 });

 it("renders TranslationReviewPanel with practice input, teacher model highlight, and toggleable explanations", async () => {
  const messages = await loadAppMessages("vi");
  const practiceHtml = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <TranslationReviewPanel
      data={dataset.translation}
      mode={ExamStudyModeSchema.enum.practice}
      onModeChange={vi.fn()}
      showExplanations
      onShowExplanationsChange={vi.fn()}
     />
    </NextIntlClientProvider>,
   ),
  );
  expect(practiceHtml).toContain(messages.ExamHub.translation.sentenceInputPlaceholder);

  const withExplanations = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <TranslationReviewPanel
      data={dataset.translation}
      mode={ExamStudyModeSchema.enum["quick-review"]}
      onModeChange={vi.fn()}
      showExplanations
      onShowExplanationsChange={vi.fn()}
     />
    </NextIntlClientProvider>,
   ),
  );

  expect(withExplanations).toContain(messages.ExamHub.translation.teacherModelLabel);
  expect(withExplanations).toContain(messages.ExamHub.translation.explanationLabel);
  expect(withExplanations).toContain("text-purple-text");
  expect(withExplanations).not.toContain("bg-purple-subtle");
  expect(withExplanations).toContain("bg-success-subtle");

  const withoutExplanations = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <TranslationReviewPanel
      data={dataset.translation}
      mode={ExamStudyModeSchema.enum["quick-review"]}
      onModeChange={vi.fn()}
      showExplanations={false}
      onShowExplanationsChange={vi.fn()}
     />
    </NextIntlClientProvider>,
   ),
  );

  expect(withoutExplanations).toContain(messages.ExamHub.translation.answerLabel);
  expect(withoutExplanations).not.toContain(messages.ExamHub.translation.explanationLabel);
 });

 it("renders ErrorCorrectionPanel in both practice and quick-review modes", async () => {
  const messages = await loadAppMessages("vi");
  const practiceHtml = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <ErrorCorrectionPanel
      data={dataset.errorCorrection}
      mode={ExamStudyModeSchema.enum.practice}
      onModeChange={vi.fn()}
      showExplanations
      onShowExplanationsChange={vi.fn()}
     />
    </NextIntlClientProvider>,
   ),
  );

  expect(practiceHtml).toContain(messages.ExamHub.actions.showHint);
  expect(practiceHtml).toContain(messages.ExamHub.actions.showAnswer);
  expect(practiceHtml).not.toContain("line-through");

  const quickHtml = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <ErrorCorrectionPanel
      data={dataset.errorCorrection}
      mode={ExamStudyModeSchema.enum["quick-review"]}
      onModeChange={vi.fn()}
      showExplanations
      onShowExplanationsChange={vi.fn()}
     />
    </NextIntlClientProvider>,
   ),
  );

  expect(quickHtml).toContain("line-through");
  expect(quickHtml).toContain(messages.ExamHub.errorCorrection.correctedLabel);
  expect(quickHtml).toContain(messages.ExamHub.errorCorrection.explanationLabel);
 });

 it("renders WordOrderPanel with auto-grade flow and GrammarDrillPanel cleanly", async () => {
  const messages = await loadAppMessages("vi");
  const wordOrderHtml = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <WordOrderPanel
      data={dataset.wordOrder}
      mode={ExamStudyModeSchema.enum.practice}
      onModeChange={vi.fn()}
      showExplanations
      onShowExplanationsChange={vi.fn()}
     />
    </NextIntlClientProvider>,
   ),
  );

  expect(wordOrderHtml).toContain(messages.ExamHub.wordOrder.answerZoneEmpty);
  expect(wordOrderHtml).not.toContain(messages.ExamHub.actions.checkAnswer);

  const grammarHtml = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <GrammarDrillPanel
      data={dataset.grammarDrills}
      mode={ExamStudyModeSchema.enum["quick-review"]}
      onModeChange={vi.fn()}
      showExplanations
      onShowExplanationsChange={vi.fn()}
     />
    </NextIntlClientProvider>,
   ),
  );

  expect(grammarHtml).toContain(messages.ExamHub.grammarDrills.completedSentenceLabel);
  expect(grammarHtml).toContain("毕竟");
  expect(grammarHtml).toContain("text-xl");
  expect(grammarHtml).toContain("Làm bài (24)");
 });

 it("renders ExamPracticeSessionShell in active and completed states", async () => {
  const messages = await loadAppMessages("vi");
  const activeHtml = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <ExamPracticeSessionShell
      currentIndex={0}
      total={10}
      answeredCount={1}
      correctCount={1}
      retryCount={0}
      isCompleted={false}
      canAdvance
      smartHint={messages.ExamHub.session.hintEnterNext}
      showExplanations
      onShowExplanationsChange={vi.fn()}
      onPrev={vi.fn()}
      onNext={vi.fn()}
      onShuffle={vi.fn()}
      onRestart={vi.fn()}
      onRetryNeedsReview={vi.fn()}
      onExit={vi.fn()}
     >
      <div>Active question</div>
     </ExamPracticeSessionShell>
    </NextIntlClientProvider>,
   ),
  );
  expect(activeHtml).toContain("Câu 1 / 10");
  expect(activeHtml).toContain("Active question");

  const doneHtml = decodeHtmlEntities(
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <ExamPracticeSessionShell
      currentIndex={9}
      total={10}
      answeredCount={10}
      correctCount={7}
      retryCount={3}
      isCompleted
      canAdvance={false}
      showExplanations
      onShowExplanationsChange={vi.fn()}
      onPrev={vi.fn()}
      onNext={vi.fn()}
      onShuffle={vi.fn()}
      onRestart={vi.fn()}
      onRetryNeedsReview={vi.fn()}
      onExit={vi.fn()}
     >
      <div />
     </ExamPracticeSessionShell>
    </NextIntlClientProvider>,
   ),
  );
  expect(doneHtml).toContain(messages.ExamHub.session.completedTitle);
  expect(doneHtml).toContain("Ôn lại 3 câu chưa đúng");
 });
});
