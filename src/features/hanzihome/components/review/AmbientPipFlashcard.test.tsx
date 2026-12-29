import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import readerDocumentMessages from "../../../../../messages/vi/reader-document.json";
import { renderToStaticMarkup } from "react-dom/server";
import { AmbientPipFlashcard } from "./AmbientPipFlashcard";
import { AmbientPipFlashcardSurface } from "./AmbientPipFlashcardSurface";
import type { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { textbookLessonToReviewLesson } from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";

const { mockLearningState } = vi.hoisted(() => ({
 mockLearningState: {
  state: {
   settings: { customVocab: [] },
   bookmarks: { lessons: [], vocab: [], grammar: [], radicals: [] },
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
  toggleBookmark: () => undefined,
  addCustomVocab: () => undefined,
  updateCustomVocab: () => undefined,
  removeCustomVocab: () => undefined,
  restoreCustomVocab: () => undefined,
  toggleCustomVocab: () => undefined,
  editWord: () => undefined,
  saveReading: () => undefined,
  savePlacePinyin: () => undefined,
  removeReading: () => undefined,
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

describe("AmbientPipFlashcard", () => {
 const lesson = getTextbookLesson("nhip-cau", 5);
 if (!lesson) throw new Error("Lesson not found");
 const reviewLesson = textbookLessonToReviewLesson(lesson);

 it("renders the hero Hanzi and context sentence prompt", () => {
  const html = renderPipMarkup(
   createElement(AmbientPipFlashcard, {
    items: reviewLesson.vocab,
    lessonTitle: "Nhịp cầu Bài 5",
   }),
  );

  expect(html).toContain("Nhịp cầu Bài 5");
  expect(html).toContain(`1/${reviewLesson.vocab.length}`);
  expect(html.replace(/<[^>]*>/g, "")).toContain(reviewLesson.vocab[0]?.hanzi);
  expect(html).toContain("Nhấn đúp để đọc từ chữ");
  expect(html).toContain('aria-label="Bật xáo trộn thẻ"');
 });

 it("shows the source and Vietnamese example on the back of a supplemental card", () => {
  const word = reviewLesson.vocab.find((item) => item.hanzi === "邮局");
  if (!word) throw new Error("Expected the supplemental exercise vocabulary");
  const html = renderPipMarkup(
   createElement(AmbientPipFlashcardSurface, {
    currentItem: word,
    isFlipped: true,
    onToggleFlip: vi.fn(),
    speakTracked: vi.fn(),
   }),
  );
  expect(html).toContain("Bài tập");
  expect(html).toContain("bưu điện huyện hỏi nguyên nhân");
 });

 it("renders close button and handles in-app floating mode", () => {
  const onClose = vi.fn();
  const html = renderPipMarkup(
   createElement(AmbientPipFlashcard, {
    items: reviewLesson.vocab,
    onClose,
    isFloatingInApp: true,
   }),
  );

  expect(html).toContain("fixed bottom-5 right-5");
  expect(html).toContain("Đóng");
 });
});
