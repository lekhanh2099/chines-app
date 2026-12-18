import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AmbientPipDictationCard } from "./AmbientPipDictationCard";
import { pipDictationSectionOptions } from "./pip-dictation-utils";
import {
 pipDictationVoicePackRequests,
 runPipDictationShortcut,
 type PipDictationShortcutContext,
} from "./useAmbientPipDictationEffects";
import { recordVocabAttempt } from "./vocab-weakness-store";
import {
 DEFAULT_VIETNAMESE_VOICE,
 sanitizeSpeechTextForVoice,
} from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import { dictationSourcesToPipItems } from "./vocab-hub-custom";
import { textbookLessonToReviewLesson } from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import { extractTextbookDictationSections } from "@/features/hanzihome/practice/textbook-dictation-texts";
import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";
import { getVocabHanziCount } from "@/features/hanzihome/utils/vocab-item";

vi.mock("@/features/speech/MandarinTtsProvider", () => ({
 useMandarinTtsControls: () => ({
  isSpeaking: false,
  isLoading: false,
  speakingRequestText: null,
  speakSequence: vi.fn(),
  stop: vi.fn(),
 }),
}));

function keyEvent(
 code: string,
 key: string,
 overrides: Partial<{
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
 }> = {},
) {
 return {
  altKey: false,
  code,
  ctrlKey: false,
  key,
  metaKey: false,
  shiftKey: false,
  ...overrides,
 };
}

function makeShortcutContext(
 overrides: Partial<PipDictationShortcutContext> = {},
): PipDictationShortcutContext {
 return {
  dictationMode: "zh-to-zh",
  handleCheck: vi.fn(),
  handleEditAgain: vi.fn(),
  handleNext: vi.fn(),
  handlePrev: vi.fn(),
  handleSeekBack: vi.fn(),
  handleSeekForward: vi.fn(),
  handleStepRate: vi.fn(),
  handleToggleHint: vi.fn(),
  handleToggleLoop: vi.fn(),
  handleTogglePlayback: vi.fn(),
  hasRecording: true,
  isChecked: false,
  isPlaying: false,
  playCurrentAudio: vi.fn(),
  stop: vi.fn(),
  ...overrides,
 };
}

describe("AmbientPipDictationCard", () => {
 const lesson = getTextbookLesson("nhip-cau", 5);
 if (!lesson) throw new Error("Lesson not found");
 const reviewLesson = textbookLessonToReviewLesson(lesson);
 const recordedSentenceItems = dictationSourcesToPipItems(extractTextbookDictationSections(lesson));

 it("renders the dictation input prompt, word counter, and audio replay button", () => {
  const html = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: reviewLesson.vocab,
    lessonTitle: "Nhịp cầu Bài 5",
   }),
  );

  expect(html).toContain("Nhịp cầu Bài 5");
  expect(html).toContain(`1/${reviewLesson.vocab.length}`);
  expect(html).toContain("Gõ chữ Hán rồi bấm Enter...");
  expect(html).toContain('enterKeyHint="done"');
  expect(html).toContain("Nghe lại");
  expect(html).toContain("(Ctrl+R)");
  expect(html).not.toContain('aria-label="Nghe lại');
  expect(html).toContain("Kiểm tra");
  expect(html).toContain('aria-label="Phát (Ctrl)"');
  expect(html).toContain('aria-label="Bật lặp lại (Alt+L)"');
  expect(html).toContain('aria-label="Phím tắt nghe chép"');
  expect(html).not.toContain("−2s");
 });

 it("renders recording seek buttons, progress bar, loop and shortcuts for recorded sentence dictation", () => {
  const html = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: recordedSentenceItems,
    lessonTitle: "Nhịp cầu Bài 5",
    isSentenceDictation: true,
   }),
  );

  expect(html).toContain('aria-label="Phát (Ctrl)"');
  expect(html).toContain("−2s");
  expect(html).toContain("+2s");
  expect(html).toContain('aria-label="Tua lùi 2 giây (Alt+←)"');
  expect(html).toContain('aria-label="Tua tới 2 giây (Alt+→)"');
  expect(html).toContain('aria-label="Bật lặp lại (Alt+L)"');
  expect(html).toContain('aria-label="Phím tắt nghe chép"');
  expect(html).toContain('aria-label="Tiến độ đoạn ghi âm"');
  expect(html).toContain('aria-label="Câu trước (Ctrl/⌘ ←)"');
 });

 it("renders a section switcher and scopes items when a secondary dictation section is selected", () => {
  const businessLesson = getTextbookLesson("tm3", 4);
  if (!businessLesson) throw new Error("Business lesson 4 not found");
  const multiSectionItems = dictationSourcesToPipItems(
   extractTextbookDictationSections(businessLesson),
  );
  const sections = pipDictationSectionOptions(multiSectionItems);
  expect(sections.length).toBeGreaterThanOrEqual(2);
  const readingSection = sections[1];
  if (!readingSection) throw new Error("Secondary reading section missing");

  const allHtml = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: multiSectionItems,
    lessonTitle: businessLesson.title,
    isSentenceDictation: true,
   }),
  );
  expect(allHtml).toContain(`1/${multiSectionItems.length}`);
  expect(allHtml).toContain(`Chọn phần bài khóa: Tất cả (${multiSectionItems.length})`);

  const readingHtml = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: multiSectionItems,
    lessonTitle: businessLesson.title,
    isSentenceDictation: true,
    initialSectionId: readingSection.id,
   }),
  );
  expect(readingHtml).toContain(`1/${readingSection.count}`);
  expect(readingHtml).toContain(`Chọn phần bài khóa: ${readingSection.label}`);
 });

 it("renders rate cycle and shuffle toolbar actions", () => {
  const html = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: reviewLesson.vocab,
    lessonTitle: "Nhịp cầu Bài 5",
   }),
  );

  expect(html).toContain("1x");
  expect(html).toContain("Tốc độ đọc");
  expect(html).toContain("Xáo trộn từ vựng (Shuffle)");
 });

 it("renders in-app floating mode with close button", () => {
  const onClose = vi.fn();
  const html = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: reviewLesson.vocab,
    onClose,
    isFloatingInApp: true,
   }),
  );

  expect(html).toContain("fixed bottom-5 right-5");
  expect(html).toContain("Đóng");
 });

 it("renders Vietnamese-to-Chinese dictation mode with Vietnamese audio prompt and helper", () => {
  const html = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: reviewLesson.vocab,
    lessonTitle: "Nhịp cầu Bài 5",
    initialMode: "vi-to-zh",
   }),
  );

  expect(html).toContain("Việt ➔ Hán");
  expect(html).toContain("Nghe tiếng Việt");
  expect(html).toContain("(Ctrl+R)");
  const [first] = reviewLesson.vocab;
  if (!first) throw new Error("fixture vocab missing");
  // The prompt says how many characters to type, since one meaning can fit 疯 and 疯狂.
  expect(html).toContain(`Nghe nghĩa tiếng Việt, gõ ${getVocabHanziCount(first)} chữ Hán...`);
  expect(html).toContain("🇨🇳 Trung");
 });

 it("renders the meaning-to-Hanzi mode with a part-of-speech prompt and no Hanzi before checking", () => {
  const html = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: reviewLesson.vocab,
    lessonTitle: "Nhịp cầu Bài 5",
    initialMode: "meaning-to-zh",
   }),
  );
  const [first] = reviewLesson.vocab;
  if (!first) throw new Error("fixture vocab missing");

  expect(html).toContain("Nhìn nghĩa ➔ Hán");
  expect(html).toContain("Nghe đáp án");
  expect(html).toContain(`Nhìn nghĩa, gõ ${getVocabHanziCount(first)} chữ Hán rồi bấm Enter...`);
  expect(html).not.toContain("Nghe thêm nghĩa tiếng Việt");
  expect(html).not.toContain(`>${first.hanzi}<`);
  expect(html).toContain('aria-label="Kiểm tra (Enter)"');
  expect(html).toContain('aria-label="Từ tiếp theo"');
 });
});

describe("runPipDictationShortcut", () => {
 it("dispatches playback, seek, rate, loop, hint and navigation shortcuts while typing in the input", () => {
  const ctx = makeShortcutContext();

  expect(runPipDictationShortcut(keyEvent("KeyR", "®", { altKey: true }), true, ctx)).toBe(true);
  expect(ctx.playCurrentAudio).toHaveBeenCalledTimes(1);

  expect(
   runPipDictationShortcut(keyEvent("ArrowLeft", "ArrowLeft", { altKey: true }), true, ctx),
  ).toBe(true);
  expect(ctx.handleSeekBack).toHaveBeenCalledTimes(1);

  expect(
   runPipDictationShortcut(keyEvent("ArrowRight", "ArrowRight", { altKey: true }), true, ctx),
  ).toBe(true);
  expect(ctx.handleSeekForward).toHaveBeenCalledTimes(1);

  expect(runPipDictationShortcut(keyEvent("ArrowUp", "ArrowUp", { altKey: true }), true, ctx)).toBe(
   true,
  );
  expect(ctx.handleStepRate).toHaveBeenCalledWith(1);

  expect(
   runPipDictationShortcut(keyEvent("ArrowDown", "ArrowDown", { altKey: true }), true, ctx),
  ).toBe(true);
  expect(ctx.handleStepRate).toHaveBeenCalledWith(-1);

  expect(runPipDictationShortcut(keyEvent("KeyL", "¬", { altKey: true }), true, ctx)).toBe(true);
  expect(ctx.handleToggleLoop).toHaveBeenCalledTimes(1);

  expect(runPipDictationShortcut(keyEvent("KeyH", "˙", { altKey: true }), true, ctx)).toBe(true);
  expect(ctx.handleToggleHint).toHaveBeenCalledTimes(1);

  expect(
   runPipDictationShortcut(keyEvent("ArrowLeft", "ArrowLeft", { ctrlKey: true }), true, ctx),
  ).toBe(true);
  expect(ctx.handlePrev).toHaveBeenCalledTimes(1);

  expect(
   runPipDictationShortcut(keyEvent("ArrowRight", "ArrowRight", { metaKey: true }), true, ctx),
  ).toBe(true);
  expect(ctx.handleNext).toHaveBeenCalledTimes(1);
 });

 it("does not hijack plain typing keys or Alt+Arrow seek when there is no recording", () => {
  const ctx = makeShortcutContext({ hasRecording: false });

  expect(runPipDictationShortcut(keyEvent("Space", " "), true, ctx)).toBe(false);
  expect(runPipDictationShortcut(keyEvent("Digit1", "1"), true, ctx)).toBe(false);
  expect(runPipDictationShortcut(keyEvent("KeyR", "r"), true, ctx)).toBe(false);
  expect(
   runPipDictationShortcut(keyEvent("ArrowLeft", "ArrowLeft", { altKey: true }), true, ctx),
  ).toBe(false);
  expect(ctx.handleSeekBack).not.toHaveBeenCalled();
 });

 it("maps Escape to edit-again when checked, stop when playing, and ignores when idle", () => {
  const checkedCtx = makeShortcutContext({
   isChecked: true,
   isPlaying: true,
  });
  expect(runPipDictationShortcut(keyEvent("Escape", "Escape"), true, checkedCtx)).toBe(true);
  expect(checkedCtx.handleEditAgain).toHaveBeenCalledTimes(1);
  expect(checkedCtx.stop).not.toHaveBeenCalled();

  const playingCtx = makeShortcutContext({
   isChecked: false,
   isPlaying: true,
  });
  expect(runPipDictationShortcut(keyEvent("Escape", "Escape"), true, playingCtx)).toBe(true);
  expect(playingCtx.stop).toHaveBeenCalledTimes(1);

  const idleCtx = makeShortcutContext({ isChecked: false, isPlaying: false });
  expect(runPipDictationShortcut(keyEvent("Escape", "Escape"), true, idleCtx)).toBe(false);
 });
});

describe("AmbientPipDictationCard silent grading", () => {
 const lesson = getTextbookLesson("nhip-cau", 5);
 if (!lesson) throw new Error("Lesson not found");
 const vocab = textbookLessonToReviewLesson(lesson).vocab;

 it("starts with the weak word, tags it and shows the session progress bar", () => {
  const weakWord = vocab[3];
  if (!weakWord) throw new Error("fixture vocab missing");
  recordVocabAttempt({
   hanzi: weakWord.hanzi,
   score: 0,
   responseMs: 1000,
   usedHint: false,
   missedChars: weakWord.hanzi,
   confusedWithOtherWord: false,
  });

  const html = renderToStaticMarkup(
   createElement(AmbientPipDictationCard, {
    items: vocab,
    initialMode: "meaning-to-zh",
   }),
  );

  expect(html).toContain(getVocabDisplayMeaning(weakWord));
  expect(html).toContain("hay sai");
  expect(html).toContain('aria-label="Số từ đã làm"');
  expect(html).toContain(`aria-valuemax="${vocab.length}"`);
  expect(html).toContain('aria-valuenow="0"');
 });
});

describe("pipDictationVoicePackRequests", () => {
 it("asks for each word's Mandarin and cleaned Vietnamese voice once", () => {
  const lesson = getTextbookLesson("nhip-cau", 5);
  if (!lesson) throw new Error("Lesson not found");
  const [first] = textbookLessonToReviewLesson(lesson).vocab;
  if (!first) throw new Error("fixture vocab missing");

  const requests = pipDictationVoicePackRequests([first, first], "zh-CN-XiaoxiaoNeural");
  expect(requests).toEqual([
   {
    text: sanitizeSpeechTextForVoice(first.hanzi, "zh-CN-XiaoxiaoNeural"),
    voice: "zh-CN-XiaoxiaoNeural",
   },
   {
    text: sanitizeSpeechTextForVoice(getVocabDisplayMeaning(first), DEFAULT_VIETNAMESE_VOICE),
    voice: DEFAULT_VIETNAMESE_VOICE,
   },
  ]);
 });
});
