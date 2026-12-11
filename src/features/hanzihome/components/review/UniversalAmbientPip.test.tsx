import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import readerDocumentMessages from "../../../../../messages/vi/reader-document.json";
import { renderToStaticMarkup } from "react-dom/server";
import { UniversalAmbientPip } from "./UniversalAmbientPip";
import type { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { adaptTextbookGrammarToPip } from "./pip-grammar-adapter";
import { dictationSourcesToPipItems } from "./vocab-hub-custom";
import { adaptTextbookPracticeToUniversal } from "@/features/hanzihome/components/practice/universal-exercise-adapter";
import { textbookLessonToReviewLesson } from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import { extractTextbookDictationSections } from "@/features/hanzihome/practice/textbook-dictation-texts";
import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";

const { mockLearningState } = vi.hoisted(() => ({
 mockLearningState: {
  state: {
   settings: { customVocab: [] },
   progress: { vocab: {}, grammar: {} },
   bookmarks: { lessons: [], vocab: [], grammar: [], radicals: [] },
   reviewHistory: [],
  },
  isLoading: false,
  isSaving: false,
  isError: false,
  isOnline: true,
  syncStatus: "synced",
  durability: "durable",
  pendingSyncCount: 0,
  lastSyncError: null,
  retrySync: async () => ({ status: "synced", syncedCount: 0, pendingCount: 0 }),
  updateSettings: () => undefined,
  updateVocabProgress: () => undefined,
  updateGrammarProgress: () => undefined,
  toggleBookmark: () => undefined,
  appendReviewHistory: () => undefined,
  recordReview: () => undefined,
  addCustomVocab: () => undefined,
  updateCustomVocab: () => undefined,
  removeCustomVocab: () => undefined,
  toggleCustomVocabByHanzi: () => undefined,
 } satisfies ReturnType<typeof useLearningState>,
}));

vi.mock("@/features/hanzihome/hooks/useLearningState", () => ({
 useLearningState: () => mockLearningState,
}));

vi.mock("@/features/speech/MandarinTtsProvider", () => ({
 useOptionalMandarinTtsControls: () => undefined,
 useMandarinTtsControls: () => ({
  isSpeaking: false,
  isLoading: false,
  speakingRequestText: null,
  speakSequence: vi.fn(),
  stop: vi.fn(),
 }),
}));

function renderPipMarkup(element: ReactNode) {
 return renderToStaticMarkup(
  <NextIntlClientProvider
   locale="vi"
   timeZone="Asia/Ho_Chi_Minh"
   messages={{ Reader: { document: readerDocumentMessages } }}
  >
   {element}
  </NextIntlClientProvider>,
 );
}

describe("UniversalAmbientPip", () => {
 const lesson = getTextbookLesson("nhip-cau", 5);
 if (!lesson) throw new Error("Lesson not found");
 const reviewLesson = textbookLessonToReviewLesson(lesson);
 const sentenceDictationItems = dictationSourcesToPipItems(
  extractTextbookDictationSections(lesson),
 );
 const grammarPoints = adaptTextbookGrammarToPip(lesson.sections);
 const practiceBlocks = lesson.sections
  .filter((sec) => sec.category === "practice")
  .flatMap((sec) => sec.blocks);
 const practiceItems = adaptTextbookPracticeToUniversal(practiceBlocks);

 it("keeps the textbook recording on sentence-dictation items so PiP plays it instead of TTS", () => {
  const recorded = sentenceDictationItems.filter((item) => item.recording !== undefined);
  expect(recorded.length).toBeGreaterThan(0);
  for (const item of recorded) expect(item.recording?.src).toMatch(/^\/audio\/nhip-cau\//u);
 });

 it("uses the app Select component instead of NativeSelect for the PiP mode switcher", () => {
  const html = renderPipMarkup(
   createElement(UniversalAmbientPip, {
    initialMode: "vocab",
    vocabItems: reviewLesson.vocab,
    sentenceDictationItems,
    grammarItems: grammarPoints,
    practiceItems: practiceItems,
    lessonTitle: "BÀI 5: 话说'面的'",
   }),
  );

  expect(html).toContain('data-slot="select-trigger"');
  expect(html).toContain('aria-label="Chọn phần học"');
  expect(html).not.toContain('data-slot="native-select"');
  expect(html).toContain(`Từ vựng (${reviewLesson.vocab.length})`);
 });

 it("renders sentence dictation mode directly when requested as initialMode", () => {
  const html = renderPipMarkup(
   createElement(UniversalAmbientPip, {
    initialMode: "sentence-dictation",
    vocabItems: reviewLesson.vocab,
    sentenceDictationItems,
    grammarItems: grammarPoints,
    practiceItems: practiceItems,
    lessonTitle: "BÀI 5: 话说'面的'",
   }),
  );

  expect(sentenceDictationItems.length).toBeGreaterThan(0);
  expect(html).toContain(`Chép chính tả (${sentenceDictationItems.length})`);
  expect(html).toContain(`1/${sentenceDictationItems.length}`);
  expect(html).toContain("Gõ câu tiếng Trung rồi bấm Enter...");
  expect(html).toContain("Nghe lại");
  expect(html).toContain("(Ctrl+R)");
  expect(html).not.toContain("Trung ➔ Hán");
 });

 it("renders dictation mode directly when requested as initialMode", () => {
  const html = renderPipMarkup(
   createElement(UniversalAmbientPip, {
    initialMode: "dictation",
    vocabItems: reviewLesson.vocab,
    grammarItems: grammarPoints,
    practiceItems: practiceItems,
    lessonTitle: "BÀI 5: 话说'面的'",
   }),
  );

  expect(html).toContain(`1/${reviewLesson.vocab.length}`);
  expect(html).toContain("Gõ chữ Hán rồi bấm Enter...");
  expect(html).toContain("Nghe lại");
 });

 it("renders grammar mode directly when requested as initialMode", () => {
  const html = renderPipMarkup(
   createElement(UniversalAmbientPip, {
    initialMode: "grammar",
    vocabItems: reviewLesson.vocab,
    grammarItems: grammarPoints,
    practiceItems: practiceItems,
    lessonTitle: "BÀI 5: 话说'面的'",
   }),
  );

  expect(html).toContain(`1/${grammarPoints.length}`);
  expect(html).toContain("得慌");
 });

 it("renders practice mode directly when requested as initialMode", () => {
  const html = renderPipMarkup(
   createElement(UniversalAmbientPip, {
    initialMode: "practice",
    vocabItems: reviewLesson.vocab,
    grammarItems: grammarPoints,
    practiceItems: practiceItems,
    lessonTitle: "BÀI 5: 话说'面的'",
   }),
  );

  expect(html).toContain(`Câu 1/${practiceItems.length}`);
  expect(html).toContain("Kiểm tra");
 });
});
