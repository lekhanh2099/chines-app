import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import { appLocales } from "@/i18n/config";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import { loadAppMessages } from "@/i18n/messages";
import type { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import * as pipHook from "@/features/hanzihome/hooks/useDocumentPip";
import {
 getTextbookLesson,
 textbookLessonSchema,
} from "@/features/hanzihome/static-json/business-chinese-static-content";
import { getItWebVocabItemsByFilter } from "@/features/hanzihome/static-json/it-web-vocab";
import { getItWebVocabCorpus } from "@/features/hanzihome/static-json/it-web-vocab.server";
import { mergeLearningStateAfterConflict } from "@/features/hanzihome/local/learning-state-conflict-merge";
import { emptyLearningState } from "@/features/hanzihome/utils/learning-state";
import {
 buildStudyBundleFromBookmarkedLessons,
 getBookmarkedTextbookGroups,
 getSelectableTextbookGroups,
 type StudyBundle,
} from "./vocab-hub-adapter";
import {
 buildTextbookLessonGroups,
 findAnyLessonOption,
 resolveAnyLessonDeck,
} from "./vocab-hub-any-lesson";
import {
 buildExercisesFromVocabItems,
 customVocabListToHanziHomeVocabItems,
} from "./vocab-hub-custom";
import { UnifiedVocabStudyHub } from "./UnifiedVocabStudyHub";
import { UnifiedVocabStudyHubInlineFlow } from "./UnifiedVocabStudyHubInlineFlow";
import { buildItQuickBundle } from "./vocab-hub-model";
import { vocabWeaknessStore } from "./vocab-weakness-store";

vi.mock("server-only", () => ({}));

const { mockLearningState, noEdits } = vi.hoisted(() => ({
 noEdits: {},
 mockLearningState: {
  state: {
   settings: {
    customVocab: [
     {
      id: "cv-1",
      hanzi: "排期",
      pinyin: "páiqī",
      meaning: "Lên lịch / xếp lịch làm",
      exampleZh: "这个需求什么时候能排期？",
      exampleVi: "Yêu cầu này khi nào xếp lịch làm được?",
      createdAt: "2026-11-07T00:00:00.000Z",
     },
    ],
   },
   bookmarks: {
    lessons: ["nhip-cau-lesson-01", "doc-hieu-lesson-01"],
    vocab: [],
    grammar: [],
    radicals: [],
   },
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
 useWordEdits: () => noEdits,
}));

// The "any lesson" source reads lesson resources through the session-scoped cache.
vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({ userId: null, user: null, isResolved: true }),
 useOptionalClientSession: () => ({ userId: null, user: null, isResolved: true }),
}));

vi.mock("@/i18n/navigation", () => ({
 Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
 useRouter: () => ({ push: vi.fn() }),
}));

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
  speakingRequestText: null,
  speakSequence: vi.fn(),
  stop: vi.fn(),
 }),
}));

/** Serves the lesson route from the bundled content, as the server does. */
function serveBundledLessons() {
 return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
  const [, bookKey = "", lessonNumber = ""] =
   /\/api\/hanzihome\/textbooks\/([^/]+)\/lessons\/(\d+)$/.exec(String(input)) ?? [];
  const book = textbookLessonSchema.shape.bookKey.parse(bookKey);
  const lesson = getTextbookLesson(book, Number(lessonNumber));
  return new Response(JSON.stringify({ lesson }), { status: lesson ? 200 : 404 });
 });
}

describe("UnifiedVocabStudyHub & Vocab Hub Adapter", () => {
 it("renders the book example and translation together in the inline vocabulary hub", async () => {
  const fetchMock = serveBundledLessons();
  try {
   const groups = getBookmarkedTextbookGroups(["nhip-cau-lesson-01"]);
   const bundle = await buildStudyBundleFromBookmarkedLessons(
    groups.flatMap((group) => group.lessons),
    noEdits,
   );
   const item = bundle.vocabItems.find((word) => word.hanzi === "坚持下去");
   if (!item) throw new Error("Missing the sourced vocabulary fixture");
   const messages = await loadAppMessages("vi");
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <QueryClientProvider client={new QueryClient()}>
      <UnifiedVocabStudyHubInlineFlow
       headingId="vocab-hub-test-heading"
       summary="1 từ"
       action={null}
       emptyText=""
       activeBundle={{ ...bundle, vocabItems: [item] }}
       lessonLabels={new Map([[item.lessonId ?? "", "Bài 1"]])}
       isExternalOpen={false}
       onReturnFromExternal={() => undefined}
      />
     </QueryClientProvider>
    </NextIntlClientProvider>,
   );
   expect(markup).toContain(">Ngữ pháp</p>");
   const emphasizedGlyphs = [...markup.matchAll(/<mark\b[^>]*>([\s\S]*?)<\/mark>/g)]
    .map((match) => match[1].replace(/<[^>]*>/g, ""))
    .join("");
   expect(emphasizedGlyphs).toContain("坚持下去");
   expect(markup).toContain("Dù có khó khăn gì cũng phải kiên trì đến cùng.");
   // The card names its lesson and offers the word's speaker; no SRS status is shown.
   expect(markup).toContain(">Bài 1</span>");
   expect(markup).toContain("Từ vựng");
   expect(markup).not.toContain("hay sai");
   expect(markup).not.toContain("Từ yếu");
  } finally {
   fetchMock.mockRestore();
  }
 });

 it("loads the IT / Web communication vocabulary corpus with 10 groups and core-20 day-1 preset", () => {
  const corpus = getItWebVocabCorpus();
  expect(corpus.groups.length).toBe(10);
  expect(corpus.meta.vocabCount).toBeGreaterThanOrEqual(250);
  expect(corpus.sentences.length).toBeGreaterThanOrEqual(15);

  const core20 = getItWebVocabItemsByFilter(corpus, { preset: "core20" });
  expect(core20.length).toBe(20);
  expect(core20.some((item) => item.hanzi.includes("需求"))).toBe(true);
  expect(core20.some((item) => item.hanzi.includes("排查"))).toBe(true);
  expect(core20.some((item) => item.hanzi.includes("上线"))).toBe(true);

  const firstGroup = corpus.groups[0];
  if (!firstGroup) throw new Error("Expected first IT group");
  const group1 = getItWebVocabItemsByFilter(corpus, {
   preset: "all",
   groupIds: [firstGroup.id],
  });
  expect(group1.length).toBe(firstGroup.items.length);
 });

 it("filters textbook groups strictly to bookmarked lessons and builds combined study bundles", async () => {
  const emptyGroups = getBookmarkedTextbookGroups([]);
  expect(emptyGroups).toHaveLength(0);

  const nhipCau1 = getTextbookLesson("nhip-cau", 1);
  const docHieu1 = getTextbookLesson("doc-hieu", 1);
  if (!nhipCau1 || !docHieu1) throw new Error("Expected textbook fixtures");

  const bookmarkedIds = [nhipCau1.id, docHieu1.id];
  const groups = getBookmarkedTextbookGroups(bookmarkedIds);
  expect(groups.length).toBe(2);
  expect(groups.map((g) => g.bookKey)).toEqual(["nhip-cau", "doc-hieu"]);
  expect(groups.every((g) => g.lessons.length === 1)).toBe(true);

  const selectedEntries = groups.flatMap((g) => g.lessons);
  const fetchMock = serveBundledLessons();
  try {
   const bundle = await buildStudyBundleFromBookmarkedLessons(selectedEntries, noEdits);
   expect(bundle.vocabItems.length).toBeGreaterThan(20);
   expect(bundle.practiceItems.length).toBeGreaterThan(10);
  } finally {
   fetchMock.mockRestore();
  }
 });

 it("loads sourced semester vocabulary and keeps one card per matching reading and meaning", async () => {
  const groups = getBookmarkedTextbookGroups([
   "nhip-cau-lesson-01",
   "nhip-cau-lesson-02",
   "nhip-cau-lesson-12",
   "business-chinese-tm3-lesson-01",
  ]);
  const fetchMock = serveBundledLessons();
  try {
   const bundle = await buildStudyBundleFromBookmarkedLessons(
    groups.flatMap((group) => group.lessons),
    noEdits,
   );
   expect(fetchMock).toHaveBeenCalledWith("/api/hanzihome/textbooks/tm3/lessons/1", {
    signal: undefined,
   });
   expect(bundle.vocabItems.filter((word) => word.hanzi === "坚持下去")).toMatchObject([
    {
     pinyin: "jiānchíxiàqù",
     examples: [
      {
       zh: "无论有什么困难，也要坚持下去。",
       vi: "Dù có khó khăn gì cũng phải kiên trì đến cùng.",
       source_ref: "Ngữ pháp",
      },
     ],
    },
   ]);
   expect(bundle.vocabItems.find((word) => word.hanzi === "信用卡")).toMatchObject({
    meaning: { meaning_vi: "thẻ tín dụng" },
    examples: [
     {
      zh: "信用卡可以给大学生提供良好的信用报告。",
      source_ref: "Bài tập",
     },
    ],
   });
   expect(bundle.vocabItems.filter((word) => word.hanzi === "尽管")).toMatchObject([
    { meaning: { meaning_vi: "cho dù" } },
    { meaning: { meaning_vi: "cứ, cứ việc (không cần e ngại)" } },
   ]);
   expect(
    bundle.vocabItems.find((word) => word.id === "nhip-cau-lesson-01-vocab-row-2"),
   ).toMatchObject({ hanzi: "发布", meaning: { meaning_vi: "đưa ra, phát, đăng" } });
  } finally {
   fetchMock.mockRestore();
  }
 });

 it("studies the words as the learner edited them, in the IT list and in a lesson", async () => {
  const lesson = getTextbookLesson("khau-ngu", 3);
  const corpus = getItWebVocabCorpus();
  const lessonWord = lesson?.vocab.at(0);
  const itWord = corpus.groups.flatMap((group) => group.items).find((word) => word.isCore20);
  if (!lesson || !lessonWord || !itWord) throw new Error("Missing the edited words");
  const editedAt = "2026-12-28T08:00:00.000Z";
  const edits = {
   wordEdits: {
    [lessonWord.wordId]: { pinyin: "pinyin mới", editedAt },
    [itWord.wordId]: { hanviet: "hán việt mới", editedAt },
   },
   meaningEdits: {
    [lessonWord.id]: { wordId: lessonWord.wordId, meaning: "nghĩa mới", editedAt },
    [itWord.id]: { wordId: itWord.wordId, meaning: "nghĩa IT mới", editedAt },
   },
  };

  const itDeck = buildItQuickBundle("preset:core20", corpus, edits);
  expect(itDeck.vocabItems.find((word) => word.placeId === itWord.id)).toMatchObject({
   meaning: { hanviet: "hán việt mới", meaning_vi: "nghĩa IT mới" },
  });
  const fetchMock = serveBundledLessons();
  try {
   const groups = getBookmarkedTextbookGroups([lesson.id]);
   const lessonDeck = await buildStudyBundleFromBookmarkedLessons(
    groups.flatMap((group) => group.lessons),
    edits,
   );
   expect(lessonDeck.vocabItems.find((word) => word.placeId === lessonWord.id)).toMatchObject({
    pinyin: "pinyin mới",
    meaning: { meaning_vi: "nghĩa mới" },
   });
  } finally {
   fetchMock.mockRestore();
  }
 });

 it("generates contextual exercises from the learner's own words", () => {
  const createdAt = "2026-11-07T00:00:00.000Z";
  const vocabItems = customVocabListToHanziHomeVocabItems([
   {
    id: "custom-0",
    hanzi: "排期",
    pinyin: "páiqī",
    meaning: "Lên lịch làm",
    exampleZh: "这个需求什么时候能排期？",
    createdAt,
   },
   { id: "custom-1", hanzi: "联调", pinyin: "", meaning: "Test tích hợp FE-BE", createdAt },
   { id: "custom-2", hanzi: "上线", pinyin: "shàngxiàn", meaning: "Go-live", createdAt },
  ]);
  const exercises = buildExercisesFromVocabItems(vocabItems);
  expect(exercises.length).toBeGreaterThanOrEqual(4);
  expect(exercises.some((ex) => ex.category === "vocab_cloze")).toBe(true);

  const choice = buildExercisesFromVocabItems(
   getItWebVocabItemsByFilter(getItWebVocabCorpus(), { preset: "core20" }).slice(0, 6),
  ).find((exercise) => exercise.interaction.type === "choice");
  expect(choice?.interaction.type).toBe("choice");
  if (!choice || choice.interaction.type !== "choice") throw new Error("Expected choice exercise");
  expect(new Set(choice.interaction.options.map((option) => option.label)).size).toBe(4);
 });

 it("merges customVocab items without data loss on conflict", () => {
  const base = emptyLearningState;
  const local = {
   ...emptyLearningState,
   settings: {
    customVocab: [
     {
      id: "local-1",
      hanzi: "排期",
      pinyin: "páiqī",
      meaning: "Lên lịch",
      createdAt: "2026-11-07T01:00:00.000Z",
     },
    ],
   },
  };
  const remote = {
   ...emptyLearningState,
   settings: {
    customVocab: [
     {
      id: "remote-1",
      hanzi: "联调",
      pinyin: "liántiáo",
      meaning: "Test tích hợp",
      createdAt: "2026-11-07T02:00:00.000Z",
     },
    ],
   },
  };

  const merged = mergeLearningStateAfterConflict({ base, local, remote });
  expect(merged.settings.customVocab).toHaveLength(2);
  expect(merged.settings.customVocab?.map((w) => w.hanzi)).toEqual(["联调", "排期"]);
 });

 it("renders UnifiedVocabStudyHub as a compact 2-row hub with custom Select triggers", async () => {
  const messages = await loadAppMessages("vi");
  // Bookmarked textbook data is loaded on demand; seed it as it is once loaded.
  const bookmarkedLessonIds = ["nhip-cau-lesson-01", "doc-hieu-lesson-01"];
  const queryClient = new QueryClient();
  queryClient.setQueryData(
   hanzihomeQueryKeys.bookmarkedTextbookGroups(bookmarkedLessonIds),
   getBookmarkedTextbookGroups(bookmarkedLessonIds),
  );
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <QueryClientProvider client={queryClient}>
     <UnifiedVocabStudyHub />
    </QueryClientProvider>
   </NextIntlClientProvider>,
  );
  expect(markup).toContain("Học từ vựng &amp; Bài tập PiP");
  expect(markup).toContain("Bài đã đánh dấu (1)");
  expect(markup).toContain("Ôn tất cả (1 bài · 70 từ)");
  expect(markup).toContain("Mở PiP học ngay");
  expect(markup).toContain("Chọn nguồn từ vựng");
  expect(markup).toContain("Chọn bài học đã đánh dấu");
 });

 it("renders the inline workspace: lesson checklist, selection summary, weak tags and chips", async () => {
  const messages = await loadAppMessages("vi");
  const bookmarkedLessonIds = ["nhip-cau-lesson-01", "doc-hieu-lesson-01"];
  const groups = getBookmarkedTextbookGroups(bookmarkedLessonIds);
  const lessons = groups.flatMap((group) => group.lessons);
  const fetchMock = serveBundledLessons();
  const bundle = await buildStudyBundleFromBookmarkedLessons(lessons, noEdits).finally(() =>
   fetchMock.mockRestore(),
  );
  const [weakWord, hardWord] = bundle.vocabItems;
  if (!weakWord || !hardWord) throw new Error("Expected bookmarked vocabulary");
  const graded = { slow: 0, hints: 0, confused: 0, missedChars: "", updatedAt: 1 };
  vocabWeaknessStore.setState(() => ({
   [weakWord.hanzi]: { ...graded, score: 2, wrong: 1, seen: 1 },
   [hardWord.hanzi]: { ...graded, score: 8, wrong: 4, seen: 4 },
  }));
  const queryClient = new QueryClient();
  queryClient.setQueryData(
   hanzihomeQueryKeys.bookmarkedTextbookGroups(bookmarkedLessonIds),
   groups,
  );
  queryClient.setQueryData(
   hanzihomeQueryKeys.bookmarkedTextbookBundle(
    lessons.map((lesson) => lesson.id),
    noEdits,
   ),
   bundle,
  );
  try {
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <QueryClientProvider client={queryClient}>
      <UnifiedVocabStudyHub defaultOpenInline />
     </QueryClientProvider>
    </NextIntlClientProvider>,
   );
   expect(markup).toContain(`Đã chọn ${bundle.vocabItems.length} từ · 2 từ yếu · 1 từ khó`);
   expect(markup).toContain(">Làm tiếp</span>");
   expect(markup).toContain(">Chọn bài</h2>");
   expect(markup).toContain("Chọn nguồn từ vựng");
   expect(markup).toContain("Chọn tất cả");
   expect(markup).toContain(`Đã chọn ${lessons.length} bài · ${bundle.vocabItems.length} từ`);
   expect(markup).toContain(">Bỏ chọn</button>");
   expect(markup).toContain("Học trong PiP");
   expect(markup).toContain("Từ yếu 2");
   expect(markup).toContain("Từ khó 1");
   expect(markup).toContain(">hay sai</span>");
   // No spaced-repetition UI: only the silent grading is shown.
   expect(markup).not.toMatch(/đến hạn|Đang học<|>Thuộc<|>Mới</u);
  } finally {
   vocabWeaknessStore.setState(() => ({}));
  }
 });

 it.each([
  {
   locale: appLocales[0],
   title: "Đang ôn tập trong cửa sổ nổi",
   description:
    "Thẻ ôn tập đang chạy trong cửa sổ Picture-in-Picture. Bạn có thể duyệt bài học hoặc chuyển sang ứng dụng khác trong khi học.",
   returnLabel: "Đưa về trang này (Đóng cửa sổ nổi)",
  },
 ])(
  "renders the PiP notice in $locale and keeps the inline session mounted",
  async ({ locale, title, description, returnLabel }) => {
   const messages = await loadAppMessages(locale);
   const queryClient = new QueryClient();
   queryClient.setQueryData(hanzihomeQueryKeys.itVocabulary, getItWebVocabCorpus());
   const pipSpy = vi.spyOn(pipHook, "useDocumentPip").mockReturnValue({
    isSupported: true,
    isOpen: true,
    pipWindow: null,
    openPip: async () => null,
    closePip: () => undefined,
   });

   try {
    const markup = renderToStaticMarkup(
     <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
      <QueryClientProvider client={queryClient}>
       <UnifiedVocabStudyHub defaultOpenInline />
      </QueryClientProvider>
     </NextIntlClientProvider>,
    );

    expect(markup).toContain(title);
    expect(markup).toContain(description);
    expect(markup).toContain(returnLabel);
    expect(markup).toContain('hidden=""');
   } finally {
    pipSpy.mockRestore();
   }
  },
 );
});

describe("PiP any-lesson source", () => {
 const emptyBundle: StudyBundle = {
  title: "Chọn bài bất kỳ",
  vocabItems: [],
  sentenceDictationItems: [],
  grammarItems: [],
  practiceItems: [],
 };
 const messages = {
  placeholder: "placeholder",
  loading: "loading",
  error: "error",
  missing: "missing",
  empty: "empty",
 };

 it("lists every library textbook lesson, including converted courses, and keeps Hán thương mại 2 hidden", () => {
  const groups = getSelectableTextbookGroups();
  expect(groups.map((group) => group.bookKey)).toEqual([
   "boya-9e-advanced-1",
   "boya-9e-advanced-2",
   "hanyu-q2-shang",
   "hanyu-q2-xia",
   "hanyu-q3-shang",
   "hanyu-q3-xia",
   "tm3",
   "nhip-cau",
   "doc-hieu",
   "khau-ngu",
  ]);
  expect(groups.find((group) => group.bookKey === "khau-ngu")?.lessons).toHaveLength(24);
  const options = buildTextbookLessonGroups(groups).flatMap((group) => group.lessons);
  expect(options.some((option) => option.lessonId.includes("tm2"))).toBe(false);
  expect(options.every((option) => option.value.startsWith("static:"))).toBe(true);
 });

 it("never auto-selects and never shows a stale deck while a new pick loads or fails", () => {
  const groups = buildTextbookLessonGroups(getSelectableTextbookGroups());
  const ready: StudyBundle = { ...emptyBundle, title: "Quyển 1 · Bài 3", vocabItems: [] };
  const base = {
   isSummaryLoading: false,
   isLoading: false,
   isError: false,
   emptyBundle,
   messages,
  };
  expect(resolveAnyLessonDeck({ ...base, selection: "" })).toEqual({
   bundle: emptyBundle,
   status: "placeholder",
   canRetry: false,
  });
  const option = findAnyLessonOption(groups, "static:khau-ngu-lesson-03");
  // Switching to a new lesson whose deck is not built yet shows loading, not the old deck.
  expect(
   resolveAnyLessonDeck({
    ...base,
    selection: "static:khau-ngu-lesson-03",
    option,
    isLoading: true,
   }),
  ).toEqual({ bundle: emptyBundle, status: "loading", canRetry: false });
  expect(
   resolveAnyLessonDeck({ ...base, selection: "static:khau-ngu-lesson-03", option }),
  ).toMatchObject({
   bundle: emptyBundle,
   status: "loading",
  });
  expect(
   resolveAnyLessonDeck({
    ...base,
    selection: "static:khau-ngu-lesson-03",
    option,
    isError: true,
    bundle: ready,
   }),
  ).toEqual({ bundle: emptyBundle, status: "error", canRetry: true });
  expect(resolveAnyLessonDeck({ ...base, selection: "static:removed" })).toMatchObject({
   status: "missing",
  });
  expect(
   resolveAnyLessonDeck({ ...base, selection: "static:removed", isSummaryLoading: true }),
  ).toMatchObject({ status: "loading" });
  expect(
   resolveAnyLessonDeck({ ...base, selection: "static:khau-ngu-lesson-03", option, bundle: ready }),
  ).toEqual({ bundle: ready, status: "empty", canRetry: false });
  const studyable = {
   ...ready,
   vocabItems: getItWebVocabItemsByFilter(getItWebVocabCorpus(), { preset: "core20" }),
  };
  expect(
   resolveAnyLessonDeck({
    ...base,
    selection: "static:khau-ngu-lesson-03",
    option,
    bundle: studyable,
   }),
  ).toEqual({ bundle: studyable, status: "", canRetry: false });
 });

 it("loads a bundled textbook pick from the server lesson route", async () => {
  const entry = getSelectableTextbookGroups()
   .flatMap((group) => group.lessons)
   .find((lesson) => lesson.id === "khau-ngu-lesson-03");
  if (!entry) throw new Error("Expected Khẩu ngữ lesson 3");
  const fetchMock = serveBundledLessons();
  try {
   const bundle = await buildStudyBundleFromBookmarkedLessons([entry], noEdits);
   expect(fetchMock).toHaveBeenCalledWith("/api/hanzihome/textbooks/khau-ngu/lessons/3", {
    signal: undefined,
   });
   expect(bundle.title).toBe(`${entry.bookLabel} · ${entry.title}`);
   expect(bundle.vocabItems.length).toBeGreaterThan(0);
  } finally {
   fetchMock.mockRestore();
  }
 });

 it("loads a converted course pick from the server lesson route", async () => {
  const entry = getSelectableTextbookGroups()
   .flatMap((group) => group.lessons)
   .find((lesson) => lesson.bookKey === "hanyu-q2-shang" && lesson.number === 3);
  if (!entry) throw new Error("Expected Hán ngữ 2 Thượng lesson 3");
  const lesson = {
   id: entry.id,
   bookKey: entry.bookKey,
   bookLabel: entry.bookLabel,
   number: entry.number,
   rawTitle: entry.title,
   title: entry.title,
   intro: [],
   sections: [],
   vocab: [
    {
     id: `${entry.id}-vocab-a`,
     wordId: "套",
     hanzi: "套",
     traditional: "",
     pinyin: "tào",
     pos: "",
     hanviet: "",
     meaning: "bộ",
    },
   ],
  };
  const fetchMock = vi
   .spyOn(globalThis, "fetch")
   .mockResolvedValue(new Response(JSON.stringify({ lesson }), { status: 200 }));
  try {
   const bundle = await buildStudyBundleFromBookmarkedLessons([entry], noEdits);
   expect(fetchMock).toHaveBeenCalledWith(
    `/api/hanzihome/textbooks/${entry.bookKey}/lessons/${entry.number}`,
    { signal: undefined },
   );
   expect(bundle.vocabItems.map((item) => item.hanzi)).toEqual(["套"]);
  } finally {
   fetchMock.mockRestore();
  }
 });

 it.each(appLocales)(
  "renders the any-lesson source with a placeholder and no deck in %s",
  async (locale) => {
   const localeMessages = await loadAppMessages(locale);
   const copy = localeMessages.BusinessChinese.vocabHub.anyLesson;
   const queryClient = new QueryClient();
   queryClient.setQueryData(
    hanzihomeQueryKeys.selectableTextbookGroups,
    getSelectableTextbookGroups(),
   );
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={localeMessages} timeZone="Asia/Ho_Chi_Minh">
     <QueryClientProvider client={queryClient}>
      <UnifiedVocabStudyHub defaultSource="lessons" />
     </QueryClientProvider>
    </NextIntlClientProvider>,
   );
   expect(markup).toContain(copy.source);
   expect(markup).toContain(copy.selectLabel);
   expect(markup).toContain(`>${copy.placeholder}</h3>`);
   expect(markup).not.toContain(" từ, ");
   // Only summaries are cached: no lesson detail/vocabulary query was started.
   expect(
    queryClient
     .getQueryCache()
     .getAll()
     .some((query) => query.queryKey[1] === "lesson-detail" && query.queryKey[2]),
   ).toBe(false);
  },
 );
});
