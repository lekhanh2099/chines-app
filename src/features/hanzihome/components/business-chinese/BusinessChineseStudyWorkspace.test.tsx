import {
 clearPendingTextbookLesson,
 setPendingTextbookLesson,
} from "./pending-textbook-lesson-store";
import type { ReaderDisplayAdapter } from "@/features/reader/model/reader-display";
import type { ComponentProps, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import businessChineseMessages from "../../../../../messages/vi/business-chinese.json";
import commonMessages from "../../../../../messages/vi/common.json";
import shellMessages from "../../../../../messages/vi/shell.json";
import ttsStudioMessages from "../../../../../messages/vi/tts-studio.json";
import readerDocumentMessages from "../../../../../messages/vi/reader-document.json";
import readerStudyMessages from "../../../../../messages/vi/reader-study.json";
import vocabMessages from "../../../../../messages/vi/vocab.json";
import { HanziInlineText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { DEFAULT_LESSON_DISPLAY_MODE } from "@/features/hanzihome/components/lesson-overview/types";
import type { UserLearningState, LessonTextDisplaySettings } from "@/features/hanzihome/types";
import type { ReaderDocumentModel } from "@/features/reader/model/reader-document.types";
import {
 getTextbookCatalog,
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { appLocales } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";
import * as exerciseAdapter from "../practice/universal-exercise-adapter";
import * as pipHook from "@/features/hanzihome/hooks/useDocumentPip";
import { SectionNavigation } from "./BusinessChineseSectionNavigation";
import { businessChineseVisibleSections } from "./business-chinese-study-utils";

const routerPushMock = vi.hoisted(() => vi.fn());
const readerDocumentMock = vi.hoisted(() => vi.fn<(document: ReaderDocumentModel) => void>());

const readerDisplayMock = vi.hoisted(() =>
 vi.fn<(display: ReaderDisplayAdapter["value"]) => void>(),
);
let mockParams = new URLSearchParams();
let mockPathname = "";
let mockSettings: UserLearningState["settings"] = {};
afterEach(() => {
 mockParams = new URLSearchParams();
 mockPathname = "";
 mockSettings = {};
 mockIsLoading = false;
});

vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({ userId: null, isResolved: true }),
 useOptionalClientSession: () => ({ userId: null, isResolved: true }),
}));

vi.mock("@/features/reader/components/Reader", async (importOriginal) => {
 const actual = await importOriginal<typeof import("@/features/reader/components/Reader")>();
 return {
  ...actual,
  Reader: (props: ComponentProps<typeof actual.Reader>) => {
   if (props.display) readerDisplayMock(props.display.value);
   if (
    typeof props.data === "object" &&
    "segments" in props.data &&
    !props.data.id.endsWith(":all")
   )
    readerDocumentMock(props.data);
   return <actual.Reader {...props} />;
  },
 };
});

const toggleBookmarkMock = vi.fn();
const mockBookmarkedLessonIds: string[] = [];
let mockIsLoading = false;

vi.mock("@/features/hanzihome/hooks/useLearningState", () => ({
 useLearningState: () => ({
  isLoading: mockIsLoading,
  state: {
   settings: { lessonTextDisplayMode: DEFAULT_LESSON_DISPLAY_MODE, ...mockSettings },
   bookmarks: { lessons: mockBookmarkedLessonIds },
   progress: { vocab: {}, grammar: {} },
  },
  toggleBookmark: toggleBookmarkMock,
  recordReview: vi.fn(),
 }),
 useLearningSettings: () => mockSettings,
 useWordEdits: () => mockSettings,
}));

vi.mock("@/hooks/useAddressQuery", () => ({
 useAddressQuery: () => mockParams.toString(),
}));

vi.mock("@/i18n/navigation", () => ({
 useRouter: () => ({ push: routerPushMock }),
 usePathname: () => mockPathname,
}));

vi.mock("@/features/hanzihome/annotations/LessonAnnotationProvider", () => ({
 useLessonAnnotationContext: () => null,
}));

import { BusinessChineseStudyWorkspace } from "./BusinessChineseStudyWorkspace";

function renderWorkspace(element: ReactNode) {
 return renderToStaticMarkup(
  <NextIntlClientProvider
   locale="vi"
   messages={{
    BusinessChinese: businessChineseMessages,
    Common: commonMessages,
    Shell: shellMessages,
    TtsStudio: ttsStudioMessages,
    Vocab: vocabMessages,
    Reader: {
     document: readerDocumentMessages,
     study: readerStudyMessages,
    },
   }}
   timeZone="Asia/Ho_Chi_Minh"
  >
   <QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>
  </NextIntlClientProvider>,
 );
}

// The static textbook corpus is parsed lazily on first access. Parse it once as
// fixture setup so that one-time cost is not charged to whichever test runs first.
beforeAll(() => {
 getTextbookCatalog();
});

// Full-lesson server renders: the first one also initializes the Pinyin dictionary, so under a
// loaded full-suite run single tests exceed Vitest's 5s default without hanging.
const fullLessonRenderTimeout = { timeout: 20_000 };

describe("BusinessChineseStudyWorkspace", fullLessonRenderTimeout, () => {
 it("prepares interactive exercises for Practice without doing that work on lesson open", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm3", 1);
  if (!lesson) throw new Error("Expected Business Chinese lesson 1.");
  const adaptExercises = vi.spyOn(exerciseAdapter, "adaptAllLessonExercises");

  try {
   mockParams = new URLSearchParams("lesson=1");
   renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);
   expect(adaptExercises).not.toHaveBeenCalled();

   mockParams.set("tab", "practice");
   renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);
   expect(adaptExercises).toHaveBeenCalledOnce();
  } finally {
   adaptExercises.mockRestore();
  }
 });

 it.each(["vocab", "practice"])("honors the saved Pinyin setting in the %s tab", (tab) => {
  const books = getTextbookCatalog();
  const book = books.find((item) => item.key === "khau-ngu");
  const lesson = getTextbookLesson("khau-ngu", 1);
  const section = lesson?.sections.find((item) => item.category === tab);
  if (!book || !lesson || !section) throw new Error(`Expected Khẩu ngữ ${tab} content.`);
  mockParams = new URLSearchParams(`lesson=1&tab=${tab}`);
  for (const showPinyin of [false, true]) {
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: {
      ...DEFAULT_LESSON_DISPLAY_MODE,
      autoDetectPinyin: true,
      showPinyin,
     },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace books={books} lesson={{ ...lesson, sections: [section] }} />,
   );
   if (showPinyin) {
    expect(markup).toContain("<ruby");
   }
  }
 });

 it("renders all source phrases with individual audio and silent semantic practice headings", () => {
  const lesson = getTextbookLesson("nhip-cau", 1);
  const section = lesson?.sections.find((item) => item.category === "practice");
  if (!lesson || !section) throw new Error("Expected the original practice section.");
  mockParams = new URLSearchParams("lesson=1&tab=practice");
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: [{ ...section, blocks: section.blocks.slice(0, 3) }] }}
   />,
  );
  const grid = markup.slice(
   markup.indexOf('id="nhip-cau-lesson-01-source-623"'),
   markup.indexOf('data-textbook-block="nhip-cau-lesson-01-source-626"'),
  );
  expect(grid.match(/data-reader-hanzi-content="true"/gu)).toHaveLength(16);
  expect(grid).not.toContain("lucide-volume-2");
  expect(grid).toContain('aria-description="Nhấn đúp để đọc từ chữ 重"');
  expect(grid).toContain('aria-description="Nhấn đúp để đọc từ chữ 命"');
  expect(grid).toContain("<ruby");
  expect(grid).not.toContain("|");
  expect(grid).toContain('data-textbook-block="nhip-cau-lesson-01-source-623"');
  expect(markup).toContain(`id="${section.id}:title"`);
  expect(markup).toMatch(/<h2\b|role="heading" aria-level="2"/u);
  expect(markup).toMatch(/<h3\b|role="heading" aria-level="3"/u);
  expect(markup).not.toContain('aria-label="Đọc tiếng Trung: 熟读下列词组"');
  expect(markup).not.toContain('aria-label="Đọc tiếng Trung: 六、练习"');
  expect(markup).toContain('aria-label="Trong trang"');
  expect(markup).toContain('data-size="toolbar"');
  expect(markup).not.toContain(">(一) 熟读下列词组</button>");
  expect(markup).not.toContain(">(二) 给下列词语填上补语</button>");
 });

 it.each([false, true])(
  "pairs all eight blank cards and reveals only their own model answers (%s)",
  (showAnswers) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "nhip-cau");
   const lesson = getTextbookLesson("nhip-cau", 1);
   const section = lesson?.sections.find((item) => item.category === "practice");
   if (!book || !lesson || !section) throw new Error("Expected the original blank exercise.");
   mockParams = new URLSearchParams("lesson=1&tab=practice");
   mockSettings = {
    bookDisplayModes: { [`static:${book.id}`]: { ...DEFAULT_LESSON_DISPLAY_MODE, showAnswers } },
   };
   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: section.blocks.slice(2, 12) }] }}
    />,
   );
   expect(markup.match(/data-practice-blank="true"/gu)).toHaveLength(8);
   expect(markup.match(/<input\b/gu)).toHaveLength(8);
   expect(markup).not.toContain('data-textbook-block="nhip-cau-lesson-01-source-636"');
   expect(markup).not.toContain("Gợi ý đáp án: →");
   expect(markup.includes('id="nhip-cau-lesson-01-source-627:answer"')).toBe(showAnswers);
   const firstCard = markup
    .split('data-textbook-block="')
    .find((part) => part.startsWith('nhip-cau-lesson-01-source-627"'));
   if (!firstCard) throw new Error("Expected the first paired blank card.");
   expect(firstCard).toContain('aria-description="Nhấn đúp để đọc từ chữ 扭"');
   expect(firstCard.includes('aria-expanded="false"')).toBe(!showAnswers);
   if (showAnswers) {
    const answerMarkup = firstCard.slice(
     firstCard.indexOf('id="nhip-cau-lesson-01-source-627:answer"'),
    );
    expect(answerMarkup).toContain('aria-description="Nhấn đúp để đọc từ chữ 扭"');
   }
   expect(firstCard).not.toContain('id="nhip-cau-lesson-01-source-628:answer"');
   expect(firstCard).not.toContain('aria-label="Đọc tiếng Trung: 摸一下 摸透了"');
  },
 );

 it("keeps original glyph offsets and ruby after a collapsed learner blank", () => {
  const lesson = getTextbookLesson("nhip-cau", 1);
  const section = lesson?.sections.find((item) => item.category === "practice");
  if (!lesson || !section) throw new Error("Expected the practice renderer.");
  mockParams = new URLSearchParams("lesson=1&tab=practice");
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{
     ...lesson,
     sections: [
      {
       ...section,
       blocks: [{ id: "offset-blank", type: "paragraph", text: "我 ＿＿＿＿＿＿ 重新", rows: [] }],
      },
     ],
    }}
   />,
  );
  const promptMarkup = markup.slice(markup.indexOf('id="offset-blank"'));
  const rubyText = Array.from(promptMarkup.matchAll(/<ruby\b[^>]*>[\s\S]*?<\/ruby>/gu), ([ruby]) =>
   Array.from(ruby.matchAll(/>([^<>]*)</g), (match) => match[1]).join(""),
  );
  expect(promptMarkup.match(/data-practice-blank="true"/gu)).toHaveLength(1);
  expect(rubyText).toContain("重chóng");
  expect(rubyText).toContain("新xīn");
  expect(promptMarkup).not.toContain("＿＿＿＿＿＿");
 });

 it("formats a real dialogue blank even when the learner prompt contains no Hanzi", () => {
  const lesson = getTextbookLesson("khau-ngu", 2);
  const section = lesson?.sections.find((item) =>
   item.blocks.some((block) => block.id === "khau-ngu-lesson-02-en-p22-b03"),
  );
  const prompt = section?.blocks.find((block) => block.id === "khau-ngu-lesson-02-en-p22-b03");
  if (!lesson || !section || !prompt)
   throw new Error("Expected the source no-Hanzi dialogue blank.");
  mockParams = new URLSearchParams("lesson=2&tab=practice");
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: [{ ...section, blocks: [prompt] }] }}
   />,
  );
  expect(markup).toContain(`data-textbook-block="${prompt.id}"`);
  expect(markup.match(/data-practice-blank="true"/gu)).toHaveLength(1);
  expect(markup).not.toContain("________________");
  expect(prompt.text).toBe("B：________________。");
 });

 it.each([false, true])(
  "preserves glyph playback controls around a real Chinese-only blank with pinyin %s",
  (showPinyin) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "khau-ngu");
   const lesson = getTextbookLesson("khau-ngu", 2);
   const section = lesson?.sections.find((item) =>
    item.blocks.some((block) => block.id === "khau-ngu-lesson-02-en-p21-b21"),
   );
   const prompt = section?.blocks.find((block) => block.id === "khau-ngu-lesson-02-en-p21-b21");
   if (!book || !lesson || !section || !prompt)
    throw new Error("Expected the original playable completion prompt.");
   mockParams = new URLSearchParams("lesson=2&tab=practice");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: { ...DEFAULT_LESSON_DISPLAY_MODE, showPinyin, autoDetectPinyin: true },
    },
   };
   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [prompt] }] }}
    />,
   );
   const promptMarkup = markup.slice(markup.indexOf(`data-textbook-block="${prompt.id}"`));
   expect(promptMarkup).toContain('data-practice-blank="true"');
   expect(promptMarkup).toContain('aria-description="Nhấn đúp để đọc từ chữ 上"');
   expect(promptMarkup).toContain('aria-description="Nhấn đúp để đọc từ chữ 持"');
   expect(promptMarkup.includes("<ruby")).toBe(showPinyin);
  },
 );

 it("renders source multiple-choice selectors beside learner text with hidden model answers", () => {
  const lesson = getTextbookLesson("nhip-cau", 1);
  const section = lesson?.sections.find((item) => item.category === "practice");
  const question = section?.blocks.find((item) => item.id === "nhip-cau-lesson-01-source-717");
  if (!lesson || !section || !question) throw new Error("Expected the original reading question.");
  mockParams = new URLSearchParams("lesson=1&tab=practice");
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: [{ ...section, blocks: [question] }] }}
   />,
  );
  for (const key of ["A", "B", "C", "D"]) {
   expect(markup).toContain(`aria-pressed="false">${key}.</button><div`);
  }
  expect(markup).not.toContain("Đáp án: D");
  expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 三"');
  expect(markup).toContain("<ruby");
  expect(markup).not.toMatch(/<button\b[^>]*>(?:(?!<\/button>)[\s\S])*<ruby/u);
  expect(markup).toContain(`id="${question.id}" data-textbook-block="${question.id}"`);
 });

 it("renders plain reorder chips and a keyword hint for the source rewrite exercise", () => {
  const lesson = getTextbookLesson("nhip-cau", 2);
  const section = lesson?.sections.find((item) => item.category === "practice");
  const blocks = section?.blocks.filter((item) =>
   ["nhip-cau-lesson-02-source-562", "nhip-cau-lesson-02-source-584"].includes(item.id),
  );
  if (!lesson || !section || !blocks || blocks.length !== 2)
   throw new Error("Expected the source rewrite and reorder exercises.");
  mockParams = new URLSearchParams("lesson=2&tab=practice");
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: [{ ...section, blocks }] }}
   />,
  );
  expect(markup).toContain("Từ gợi ý: 凡……没有不……的");
  expect(markup.match(/<input\b/gu)).toHaveLength(2);
  for (const token of ["在", "故意", "他", "借口", "是", "分明", "找"])
   expect(markup).toContain(`aria-pressed="false">${token}</button>`);
  expect(markup).not.toContain("他分明是在故意找借口。");
 });

 it.each([false, true])(
  "renders judgment choices within statement cells and preserves hidden answer columns (%s)",
  (showAnswers) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "nhip-cau");
   const lesson = getTextbookLesson("nhip-cau", 1);
   const section = lesson?.sections.find((item) => item.category === "practice");
   const table = section?.blocks.find((item) => item.id === "nhip-cau-lesson-01-source-697");
   if (!book || !lesson || !section || !table)
    throw new Error("Expected the original judgment table.");
   mockParams = new URLSearchParams("lesson=1&tab=practice");
   mockSettings = {
    bookDisplayModes: { [`static:${book.id}`]: { ...DEFAULT_LESSON_DISPLAY_MODE, showAnswers } },
   };
   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [table] }] }}
    />,
   );
   expect(markup.match(/<td\b/gu)).toHaveLength(showAnswers ? 32 : 16);
   expect(markup.match(/aria-pressed="false">Đúng \(Đ\)<\/button>/gu)).toHaveLength(8);
   expect(markup.match(/aria-pressed="false">Sai \(S\)<\/button>/gu)).toHaveLength(8);
   expect(
    markup
     .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/g, "")
     .replace(/<[^>]*>/g, "")
     .includes("是因为激动，用力过猛才洒了葵花子。"),
   ).toBe(showAnswers);
  },
 );

 it.each([false, true])("preserves annotated judgment answers for reveal (%s)", (showAnswers) => {
  const books = getTextbookCatalog();
  const book = books.find((item) => item.key === "nhip-cau");
  const lesson = getTextbookLesson("nhip-cau", 6);
  const section = lesson?.sections.find((item) => item.category === "practice");
  const table = section?.blocks.find((item) => item.id === "nhip-cau-lesson-06-source-865");
  if (!book || !lesson || !section || !table)
   throw new Error("Expected the source annotated judgments.");
  mockParams = new URLSearchParams("lesson=6&tab=practice");
  mockSettings = {
   bookDisplayModes: { [`static:${book.id}`]: { ...DEFAULT_LESSON_DISPLAY_MODE, showAnswers } },
  };
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={books}
    lesson={{ ...lesson, sections: [{ ...section, blocks: [table] }] }}
   />,
  );
  expect(markup.match(/<td\b/gu)).toHaveLength(showAnswers ? 30 : 20);
  expect(markup.match(/aria-pressed="false">Sai \(S\)<\/button>/gu)).toHaveLength(10);
  expect(markup.includes("S (6 tuổi)")).toBe(showAnswers);
  expect(markup.includes("S (quốc tế)")).toBe(showAnswers);
  expect(table.rows[1]?.[2]).toBe("S (6 tuổi)");
 });

 it.each(appLocales)(
  "%s renders practice controls through the real locale bundle",
  async (locale) => {
   const lesson = getTextbookLesson("nhip-cau", 1);
   const section = lesson?.sections.find((item) => item.category === "practice");
   const item = section?.blocks.find((block) => block.id === "nhip-cau-lesson-01-source-649");
   if (!lesson || !section || !item) throw new Error("Expected the source keyword completion.");
   mockParams = new URLSearchParams("lesson=1&tab=practice");
   const messages = await loadAppMessages(locale);
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <QueryClientProvider client={new QueryClient()}>
      <BusinessChineseStudyWorkspace
       books={getTextbookCatalog()}
       lesson={{ ...lesson, sections: [{ ...section, blocks: [item] }] }}
      />
     </QueryClientProvider>
    </NextIntlClientProvider>,
   );
   expect(markup).toContain(`placeholder="${messages.BusinessChinese.practice.inputPlaceholder}"`);
   expect(markup).toContain(messages.BusinessChinese.practice.checkAnswer);
   expect(markup).toContain(
    messages.BusinessChinese.practice.keywordHint.replace("{keyword}", "富裕"),
   );
   expect(markup).not.toContain("(富裕)");
   expect(markup).not.toContain("BusinessChinese.practice.");
  },
 );

 it("renders each grammar point with its own heading, navigation target and original audio", () => {
  const lesson = getTextbookLesson("nhip-cau", 3);
  const section = lesson?.sections.find((item) => item.category === "grammar");
  if (!lesson || !section) throw new Error("Expected Nhịp cầu lesson 3 grammar.");
  mockParams = new URLSearchParams("lesson=3&tab=grammar");

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />,
  );

  expect(markup.match(/<h2\b|role="heading" aria-level="2"/g)).toHaveLength(8);
  expect(markup).not.toMatch(/<h2\b[^>]*>\s*<div/);
  expect(markup).toContain(`id="${section.id}"`);
  expect(markup).not.toContain(`id="${section.id}:title"`);
  for (const heading of section.blocks.filter((item) => item.type === "subheading")) {
   expect(markup.split(` id="${heading.id}"`)).toHaveLength(2);
   if (heading !== section.blocks[0]) {
    expect(markup).toContain(`id="${section.id}:${heading.id}"`);
   }
  }
  expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 他"');
  expect(markup.replace(/<[^>]*>/g, "")).toContain("Anh ấy chưa bao giờ lãng phí lương thực.");
  expect(markup).not.toContain("2xl:grid-cols-2");
  expect(markup).not.toContain("max-w-4xl");
  expect(markup).not.toContain("max-w-5xl");
 });

 it("opens grammar navigation from one compact toolbar and lists all eight section targets", () => {
  const lesson = getTextbookLesson("nhip-cau", 5);
  if (!lesson) throw new Error("Expected Nhịp cầu lesson 5.");
  mockParams = new URLSearchParams("lesson=5&tab=grammar");

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />,
  );

  const trigger = markup.match(/<button\b[^>]* aria-label="Trong trang"[^>]*>/u)?.[0];
  if (!trigger) throw new Error("Expected a grammar navigation trigger in the toolbar.");
  expect(trigger).toContain('aria-haspopup="dialog"');
  expect(trigger).toContain('aria-expanded="false"');
  expect(markup.match(/role="tab"/gu)).toHaveLength(1);
  expect(markup).not.toContain('aria-label="Đánh dấu bài học kỳ này"');
  expect(markup).toContain('aria-label="Các phần khác của bài học"');
  expect(markup).not.toMatch(/<nav\b[^>]* aria-label="Trong trang"/u);

  const navigation = renderWorkspace(
   <SectionNavigation
    isGrammar
    sections={businessChineseVisibleSections(lesson.sections, "grammar")}
    onSelect={vi.fn()}
   />,
  );
  const buttons = [
   ...navigation.matchAll(/<button\b[^>]* aria-controls="([^"]+)"[^>]*>(.*?)<\/button>/gu),
  ];

  const labels = ["……得慌", "至多", "一……就……", "不仅", "从而", "……过来", "无论", "……下来"];
  for (const [index, label] of labels.entries()) {
   expect(buttons[index]?.[2]).toContain(`>${index + 1}</span>`);
   expect(buttons[index]?.[2]).toContain(
    `>${renderToStaticMarkup(<HanziInlineText text={label} />)}<`,
   );
  }
  expect(buttons.map(([, id]) => id)).toEqual([
   "nhip-cau-lesson-05-section-4",
   ...[418, 440, 458, 478, 494, 514, 532].map(
    (source) => `nhip-cau-lesson-05-section-4:nhip-cau-lesson-05-source-${source}`,
   ),
  ]);
  for (const [, id] of buttons) expect(markup).toContain(`<section id="${id}"`);
  expect(navigation.match(/aria-current="location"/gu)).toHaveLength(1);
 });

 it.each([true, false])("applies grammar reader size and pinyin visibility (%s)", (showPinyin) => {
  const books = getTextbookCatalog();
  const book = books.find((item) => item.key === "nhip-cau");
  const lesson = getTextbookLesson("nhip-cau", 3);
  const section = lesson?.sections.find((item) => item.category === "grammar");
  if (!book || !lesson || !section) throw new Error("Expected Nhịp cầu lesson 3 grammar.");
  mockParams = new URLSearchParams("lesson=3&tab=grammar");
  mockSettings = {
   bookDisplayModes: {
    [`static:${book.id}`]: {
     ...DEFAULT_LESSON_DISPLAY_MODE,
     autoDetectPinyin: true,
     showPinyin,
     hanziSize: "lg",
    },
   },
  };

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={books}
    lesson={{ ...lesson, sections: [{ ...section, blocks: section.blocks.slice(0, 4) }] }}
   />,
  );

  expect(markup.includes("<ruby")).toBe(showPinyin);
  expect(markup).toContain("font-size:clamp(1.25rem, 3.5vw, 1.375rem)");
  expect(markup).not.toContain("text-[0.62em]");
 });

 it.each([true, false])(
  "separates grammar translations and interpretation notes (%s)",
  (showMeaning) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "nhip-cau");
   const lesson = getTextbookLesson("nhip-cau", 3);
   const section = lesson?.sections.find((item) => item.category === "grammar");
   const heading = section?.blocks[0];
   const example = section?.blocks.find((item) => item.text.startsWith("(6) 情况"));
   if (!book || !lesson || !section || !heading || !example)
    throw new Error("Expected the 从来 comparison.");
   mockParams = new URLSearchParams("lesson=3&tab=grammar");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: { ...DEFAULT_LESSON_DISPLAY_MODE, showMeaning },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [heading, example] }] }}
    />,
   );

   expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 情"');
   expect(markup).not.toContain('aria-label="Đọc từ chữ 情"');
   expect(markup.includes('lang="vi">Tình hình chưa bao giờ tốt.</p>')).toBe(showMeaning);
   expect(markup.includes('lang="vi">vẫn không tốt</p>')).toBe(showMeaning);
  },
 );

 it.each(getTextbookCatalog())(
  "renders $label source content in one full-width vertical document",
  (book) => {
   const lesson = getTextbookLesson(book.key, 1);
   const section =
    lesson?.sections.find((item) => item.category === "grammar") ??
    lesson?.sections.find((item) => item.category === "practice");
   if (!lesson || !section) throw new Error(`Expected source content for ${book.key}.`);
   const blocks = section.blocks.slice(0, 5);
   mockParams = new URLSearchParams(`lesson=1&tab=${section.category}`);

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={getTextbookCatalog()}
     lesson={{ ...lesson, sections: [{ ...section, blocks }] }}
    />,
   );
   const textBlocks = blocks.filter(
    (block) => block.type !== "table" && !block.image && !block.text.includes("→"),
   );
   const positions = textBlocks.map((block) => markup.indexOf(`data-textbook-block="${block.id}"`));

   expect(markup.match(/data-textbook-document/g)).toHaveLength(1);
   expect(positions.every((position) => position >= 0)).toBe(true);
   expect(positions).toEqual([...positions].sort((left, right) => left - right));
   expect(markup.includes("2xl:grid-cols-2")).toBe(false);
   expect(markup.includes("max-w-4xl")).toBe(false);
   expect(markup.includes("max-w-5xl")).toBe(false);
  },
 );

 it.each([true, false])(
  "keeps the optional grammar object inline in the formula with meanings %s",
  (showMeaning) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "nhip-cau");
   const lesson = getTextbookLesson("nhip-cau", 1);
   const section = lesson?.sections.find((item) => item.category === "grammar");
   const formula = section?.blocks.find((block) => block.id === "nhip-cau-lesson-01-source-395");
   if (!book || !lesson || !section || !formula)
    throw new Error("Expected the original 轻易 formula with its optional object.");
   mockParams = new URLSearchParams("lesson=1&tab=grammar");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: { ...DEFAULT_LESSON_DISPLAY_MODE, showPinyin: false, showMeaning },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [formula] }] }}
    />,
   );

   expect(markup.includes('data-textbook-formula="true"')).toBe(true);
   const textContent = Array.from(markup.matchAll(/>([^<>]*)</g), (match) => match[1]).join("");
   expect(textContent).toContain("Chủ ngữ + 轻易 + Động từ + (Tân ngữ)");
   expect(markup.includes('lang="vi">Tân ngữ</p>')).toBe(false);
   expect(markup).toContain(`id="${formula.id}"`);
   expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 轻"');
  },
 );

 it("keeps later grammar meanings after their original examples in a frameless document flow", () => {
  const lesson = getTextbookLesson("nhip-cau", 1);
  const section = lesson?.sections.find((item) => item.category === "grammar");
  if (!lesson || !section) throw new Error("Expected the original 轻易 grammar point.");
  const blocks = section.blocks.slice(0, 12);
  mockParams = new URLSearchParams("lesson=1&tab=grammar");

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: [{ ...section, blocks }] }}
   />,
  );
  const documentMarkup = markup.slice(markup.indexOf("data-textbook-document"));
  const positions = blocks.map((block) => markup.indexOf(`data-textbook-block="${block.id}"`));

  expect(markup.includes("data-textbook-document")).toBe(true);
  expect(documentMarkup.includes('data-slot="card"')).toBe(false);
  for (const block of blocks) {
   expect(markup.split(`data-textbook-block="${block.id}"`)).toHaveLength(2);
   expect(markup).toContain(`id="${block.id}"`);
  }
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect(positions).toEqual([...positions].sort((left, right) => left - right));
  expect(markup.includes("Ý nghĩa 2:")).toBe(true);
 });

 it("preserves the source grammar note after its examples when translations are hidden", () => {
  const books = getTextbookCatalog();
  const book = books.find((item) => item.key === "nhip-cau");
  const lesson = getTextbookLesson("nhip-cau", 1);
  const section = lesson?.sections.find((item) => item.category === "grammar");
  if (!book || !lesson || !section) throw new Error("Expected Nhịp cầu grammar source.");
  const noteIndex = section.blocks.findIndex(
   (block) => block.id === "nhip-cau-lesson-01-source-463",
  );
  if (noteIndex < 2) throw new Error("Expected the original 凭 note and its preceding examples.");
  const blocks = section.blocks.slice(noteIndex - 2, noteIndex + 1);
  mockParams = new URLSearchParams("lesson=1&tab=grammar");
  mockSettings = {
   bookDisplayModes: {
    [`static:${book.id}`]: {
     ...DEFAULT_LESSON_DISPLAY_MODE,
     showPinyin: false,
     showMeaning: false,
    },
   },
  };

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={books}
    lesson={{ ...lesson, sections: [{ ...section, blocks }] }}
   />,
  );
  const positions = blocks.map((block) => markup.indexOf(`data-textbook-block="${block.id}"`));

  expect(markup.includes("Lưu ý:")).toBe(true);
  const textContent = Array.from(markup.matchAll(/>([^<>]*)</g), (match) => match[1]).join("");
  expect(textContent).toContain("là cấu trúc cố định, biểu thị sự chất vấn.");
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect(positions).toEqual([...positions].sort((left, right) => left - right));
 });

 it("keeps grammar headings compact while preserving the chosen learner font and example size", () => {
  const books = getTextbookCatalog();
  const book = books.find((item) => item.key === "nhip-cau");
  const lesson = getTextbookLesson("nhip-cau", 1);
  const section = lesson?.sections.find((item) => item.category === "grammar");
  const heading = section?.blocks[0];
  const example = section?.blocks.find((block) => block.id === "nhip-cau-lesson-01-source-397");
  if (!book || !lesson || !section || !heading || !example)
   throw new Error("Expected the original grammar heading and example.");
  mockParams = new URLSearchParams("lesson=1&tab=grammar");
  mockSettings = {
   bookDisplayModes: {
    [`static:${book.id}`]: {
     ...DEFAULT_LESSON_DISPLAY_MODE,
     showPinyin: false,
     hanziFont: "songti",
     hanziSize: "3xl",
    },
   },
  };

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={books}
    lesson={{ ...lesson, sections: [{ ...section, blocks: [heading, example] }] }}
   />,
  );
  const headingMarkup = markup
   .split('data-textbook-block="')
   .find((block) => block.startsWith(`${heading.id}"`));
  const exampleMarkup = markup
   .split('data-textbook-block="')
   .find((block) => block.startsWith(`${example.id}"`));
  if (!headingMarkup || !exampleMarkup) throw new Error("Expected both source blocks.");

  expect(headingMarkup).toMatch(/<h2\b|role="heading" aria-level="2"/);
  expect(headingMarkup).toContain("font-family:var(--font-reading-noto-serif)");
  expect(headingMarkup).toContain("font-size:clamp(1.25rem, 3.5vw, 1.375rem)");
  expect(headingMarkup.includes("font-size:clamp(1.75rem, 5vw, 2.625rem)")).toBe(false);
  expect(exampleMarkup).toContain("font-family:var(--font-reading-noto-serif)");
  expect(exampleMarkup).toContain("font-size:clamp(1.75rem, 5vw, 2.625rem)");
 });

 it.each(appLocales)("%s renders document guidance from its real locale bundle", async (locale) => {
  const lesson = getTextbookLesson("nhip-cau", 1);
  const section = lesson?.sections.find((item) => item.category === "grammar");
  const usage = section?.blocks.find((block) => block.id === "nhip-cau-lesson-01-source-391");
  const example = section?.blocks.find((block) => block.id === "nhip-cau-lesson-01-source-397");
  if (!lesson || !section || !usage || !example)
   throw new Error("Expected the original explanation and example.");
  mockParams = new URLSearchParams("lesson=1&tab=grammar");
  const messages = await loadAppMessages(locale);
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <QueryClientProvider client={new QueryClient()}>
     <BusinessChineseStudyWorkspace
      books={getTextbookCatalog()}
      lesson={{ ...lesson, sections: [{ ...section, blocks: [usage, example] }] }}
     />
    </QueryClientProvider>
   </NextIntlClientProvider>,
  );

  expect(markup.includes(messages.BusinessChinese.content.explanation)).toBe(true);
  expect(markup.includes(messages.BusinessChinese.content.examples)).toBe(true);
  expect(markup.includes("Cách dùng:")).toBe(true);
  expect(markup.includes("Lưu ý")).toBe(false);
  expect(markup.includes("BusinessChinese.content.")).toBe(false);
 });

 it.each([
  { showPinyin: true, showMeaning: true, autoDetectPinyin: true },
  { showPinyin: false, showMeaning: true, autoDetectPinyin: true },
  { showPinyin: true, showMeaning: false, autoDetectPinyin: true },
  { showPinyin: false, showMeaning: false, autoDetectPinyin: true },
  { showPinyin: false, showMeaning: false, autoDetectPinyin: false },
 ])(
  "starts grammar tap reveal in Hanzi with saved visibility $showPinyin/$showMeaning and automatic pinyin $autoDetectPinyin",
  ({ showPinyin, showMeaning, autoDetectPinyin }) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "nhip-cau");
   const lesson = getTextbookLesson("nhip-cau", 1);
   const section = lesson?.sections.find((item) => item.category === "grammar");
   const example = section?.blocks.find((block) => block.id === "nhip-cau-lesson-01-source-397");
   if (!book || !lesson || !section || !example)
    throw new Error("Expected the original 轻易 grammar example.");
   mockParams = new URLSearchParams("lesson=1&tab=grammar");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: {
      ...DEFAULT_LESSON_DISPLAY_MODE,
      autoDetectPinyin,
      showPinyin,
      showMeaning,
      hanziFont: "songti",
      hanziSize: "lg",
      revealMode: "tap",
     },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [example] }] }}
    />,
   );
   const exampleMarkup = markup
    .split('data-textbook-block="')
    .find((block) => block.startsWith(`${example.id}"`));
   if (!exampleMarkup) throw new Error("Expected the original grammar example block.");

   expect(exampleMarkup.includes("<ruby")).toBe(false);
   expect(exampleMarkup.includes("Bạn chưa hiểu rõ tình hình")).toBe(false);
   expect(exampleMarkup.includes('aria-description="Nhấn đúp để đọc từ chữ 你"')).toBe(true);
   expect(exampleMarkup).toContain("font-family:var(--font-reading-noto-serif)");
   expect(exampleMarkup).toContain("font-size:clamp(1.25rem, 3.5vw, 1.375rem)");
   expect(exampleMarkup.includes(businessChineseMessages.actions.revealPinyin)).toBe(
    autoDetectPinyin,
   );
   expect(exampleMarkup.includes(businessChineseMessages.actions.revealMeaning)).toBe(
    !autoDetectPinyin,
   );
   expect(exampleMarkup).not.toContain(businessChineseMessages.actions.revealHanzi);
  },
 );

 it.each([true, false])(
  "starts numbered practice prompts in Hanzi and skips unavailable data with automatic pinyin %s",
  (autoDetectPinyin) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "khau-ngu");
   const lesson = getTextbookLesson("khau-ngu", 1);
   const section = lesson?.sections.find((item) => item.category === "practice");
   const prompt = section?.blocks.find((block) => block.id === "khau-ngu-lesson-01-en-p15-b03");
   if (!book || !lesson || !section || !prompt)
    throw new Error("Expected the original numbered practice prompt.");
   mockParams = new URLSearchParams("lesson=1&tab=practice");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: {
      ...DEFAULT_LESSON_DISPLAY_MODE,
      autoDetectPinyin,
      showPinyin: false,
      showMeaning: false,
      hanziFont: "songti",
      hanziSize: "lg",
      revealMode: "tap",
     },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [prompt] }] }}
    />,
   );
   const promptMarkup = markup
    .split('data-textbook-block="')
    .find((block) => block.startsWith(`${prompt.id}"`));
   if (!promptMarkup) throw new Error("Expected the numbered practice question block.");

   expect(promptMarkup.includes("<ruby")).toBe(false);
   expect(promptMarkup).toContain("font-family:var(--font-reading-noto-serif)");
   expect(promptMarkup).toContain("font-size:clamp(1.25rem, 3.5vw, 1.375rem)");
   expect(
    promptMarkup.includes(
     `aria-description="Nhấn đúp để đọc từ chữ ${Array.from(prompt.text).find((character) => /\p{Script=Han}/u.test(character))}"`,
    ),
   ).toBe(true);
   expect(promptMarkup.includes(businessChineseMessages.actions.revealPinyin)).toBe(
    autoDetectPinyin,
   );
   expect(promptMarkup).not.toContain(businessChineseMessages.actions.revealMeaning);
   expect(promptMarkup).not.toContain(businessChineseMessages.actions.revealHanzi);
  },
 );

 it("preserves the complete narration in both lines of a quoted grammar example", () => {
  const lesson = getTextbookLesson("nhip-cau", 8);
  const section = lesson?.sections.find((item) => item.category === "grammar");
  const heading = section?.blocks[0];
  const example = section?.blocks.find((item) => item.id === "nhip-cau-lesson-08-source-528");
  if (!lesson || !section || !heading || !example)
   throw new Error("Expected the narrated grammar example.");
  mockParams = new URLSearchParams("lesson=8&tab=grammar");

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: [{ ...section, blocks: [heading, example] }] }}
   />,
  );

  expect(markup.replace(/<[^>]*>/g, "")).toContain("Ông Bạch kiên quyết nói:");
  expect(markup.replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/g, "").replace(/<[^>]*>/g, "")).toContain(
   "白先生坚决地说",
  );
  expect(markup).toContain("Mọi người đều đang làm việc, làm sao tôi có thể nghỉ?");
 });

 it("keeps split source dialogue turns adjacent and ordered in the practice document", () => {
  const lesson = getTextbookLesson("khau-ngu", 1);
  const section = lesson?.sections.find((item) => item.category === "practice");
  if (!lesson || !section) throw new Error("Expected Khẩu ngữ lesson 1 practice.");
  const firstIndex = section.blocks.findIndex(
   (block) => block.id === "khau-ngu-lesson-01-en-p16-b07",
  );
  const turns = section.blocks.slice(firstIndex, firstIndex + 4);
  const [firstA, firstB, nextA, nextB] = turns;
  if (firstIndex < 0 || !firstA || !firstB || !nextA || !nextB)
   throw new Error("Expected the first two source A/B question pairs.");
  mockParams = new URLSearchParams("lesson=1&tab=practice");

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: [{ ...section, blocks: turns }] }}
   />,
  );
  expect(markup.includes("data-textbook-document")).toBe(true);
  for (const turn of turns) {
   expect(markup.split(`data-textbook-block="${turn.id}"`)).toHaveLength(2);
  }
  const positions = turns.map((block) => markup.indexOf(`id="${block.id}"`));
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect(positions).toEqual([...positions].sort((left, right) => left - right));
 });

 it.each([true, false])(
  "preserves practice learner font, size and pinyin with a subordinate instruction heading (%s)",
  (showPinyin) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "khau-ngu");
   const lesson = getTextbookLesson("khau-ngu", 1);
   const section = lesson?.sections.find((item) => item.category === "practice");
   const instruction = section?.blocks.find(
    (block) => block.id === "khau-ngu-lesson-01-en-p16-b01",
   );
   const firstA = section?.blocks.find((block) => block.id === "khau-ngu-lesson-01-en-p16-b07");
   const firstB = section?.blocks.find((block) => block.id === "khau-ngu-lesson-01-en-p16-b08");
   if (!book || !lesson || !section || !instruction || !firstA || !firstB)
    throw new Error("Expected the source dialogue completion exercise.");
   mockParams = new URLSearchParams("lesson=1&tab=practice");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: {
      ...DEFAULT_LESSON_DISPLAY_MODE,
      autoDetectPinyin: true,
      showPinyin,
      hanziFont: "songti",
      hanziSize: "lg",
     },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [instruction, firstA, firstB] }] }}
    />,
   );
   const instructionMarkup = markup.slice(
    markup.indexOf(`id="${instruction.id}"`),
    markup.indexOf(`id="${firstA.id}"`),
   );
   const question = markup
    .split('data-textbook-block="')
    .find((block) => block.startsWith(`${firstA.id}"`));
   if (!question) throw new Error("Expected the practice question block.");

   expect(instructionMarkup).toMatch(/<h3\b|role="heading" aria-level="3"/);
   expect(instructionMarkup).not.toMatch(/<h2\b|role="heading" aria-level="2"/);
   expect(question.includes("<ruby")).toBe(showPinyin);
   expect(question).toContain("font-family:var(--font-reading-noto-serif)");
   expect(question).toContain("font-size:clamp(1.25rem, 3.5vw, 1.375rem)");
  },
 );

 it("renders the fourth review with hidden source answers and no invented Bài 24 heading", () => {
  const lesson = getTextbookLesson("khau-ngu", 24);
  if (!lesson) throw new Error("Expected fourth Khẩu ngữ review.");
  mockParams = new URLSearchParams("lesson=24&tab=practice");
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />,
  );
  expect(markup).toContain(lesson.title);
  expect(markup).not.toContain("Bài 24");
  expect(markup).toContain("Hiện đáp án");
  expect(markup).not.toContain("正确答案：");
  expect(markup).toContain("城市交通");
  expect(markup).toContain("环保知识");
 });

 it.each([5, 7, 9])(
  "keeps the school source exercise image and original lesson number for Khẩu ngữ %i",
  (number) => {
   const lesson = getTextbookLesson("khau-ngu", number);
   if (!lesson) throw new Error(`Expected Khẩu ngữ lesson ${number}.`);
   mockParams = new URLSearchParams(`lesson=${number}&tab=practice`);
   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />,
   );
   const images = lesson.sections
    .flatMap((section) => section.blocks)
    .flatMap((block) => (block.image ? [block.image] : []));
   expect(images).toHaveLength(1);
   for (const image of images) {
    expect(markup).toContain(`src="${image.src}"`);
    expect(markup).toContain(`alt="${image.alt}"`);
    expect(markup).toContain(`width="${image.width}"`);
    expect(markup).toContain(`height="${image.height}"`);
   }
   expect(markup).not.toContain("/_next/image");
   expect(markup).toContain(lesson.title);
   expect(markup).not.toContain(`Bài ${number}/5`);
   expect(markup).not.toContain("Hiện đáp án");
  },
 );

 it.each(getTextbookCatalog())(
  "omits the duplicate book sidebar for $label",
  (book) => {
   const lesson = getTextbookLesson(book.key, 1);
   if (!lesson) throw new Error(`Expected first lesson of ${book.key}.`);
   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />,
   );
   const hasUnrecordedTextSection = lesson.sections.some(
    (section) => section.category === "text" && !section.audio,
   );
   expect(markup).not.toContain(businessChineseMessages.sidebarLabel);
   expect(markup).not.toContain(businessChineseMessages.bookSelectLabel);
   // The only panel beside the text is the lesson's own table of contents.
   for (const [panel] of markup.matchAll(/<aside\b[^>]*>/gu)) {
    expect(panel).toContain('aria-label="Trong trang"');
    expect(panel).toContain("hidden 2xl:flex");
   }
   expect(markup).not.toContain("xl:grid-cols-[3.25rem_minmax(0,1fr)]");
   expect(markup).toContain("Trong trang");
   if (hasUnrecordedTextSection) {
    expect(markup).toContain("Nghe bài");
   } else {
    expect(markup).not.toContain("Nghe bài");
   }
   expect(markup).toContain("2xl:grid-cols-[auto_minmax(0,1fr)]");
   if (markup.includes("data-reader-toolbar")) {
    expect(markup.indexOf("Trong trang")).toBeLessThan(markup.indexOf("data-reader-toolbar"));
   }
   expect(markup).toContain('<span class="min-w-0 flex-1 truncate');
  },
  15_000,
 );

 it.each(["nhip-cau", "doc-hieu", "khau-ngu"])(
  "keeps real %s source sections in order with one All-view reader per source text section",
  (bookKey) => {
   const book = getTextbookCatalog().find((item) => item.key === bookKey);
   const lesson = book ? getTextbookLesson(book.key, 1) : null;
   if (!lesson) throw new Error(`Expected ${bookKey} lesson 1.`);
   readerDocumentMock.mockClear();
   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />,
   );
   const positions = lesson.sections.map((section) => markup.indexOf(`id="${section.id}"`));

   expect(positions.every((position) => position >= 0)).toBe(true);
   expect(positions).toEqual([...positions].sort((left, right) => left - right));
   const textSections = lesson.sections.filter((section) => section.category === "text");
   const readers = readerDocumentMock.mock.calls.map(([document]) => document);
   expect(readers.map((reader) => reader.sections.map((section) => section.id))).toEqual(
    textSections.map((section) => [section.id]),
   );
   expect(new Set(readers.map((reader) => reader.id)).size).toBe(textSections.length);
   for (const reader of readers) {
    expect(reader.segments.every((segment) => segment.sectionId === reader.sections[0]?.id)).toBe(
     true,
    );
   }
   expect(readers.slice(1).every((reader) => !reader.title && !reader.titleVi)).toBe(true);
   expect(markup.match(/data-reader-toolbar/g)).toHaveLength(textSections.length);

   expect(markup).toContain("Từ vựng bài này");
   expect(markup).toContain(`${lesson.vocab.length} từ chính`);
  },
  15_000,
 );

 it("uses the same reader for all five unit articles without dropping temperatures or meanings", () => {
  const lesson = getTextbookLesson("doc-hieu", 1);
  if (!lesson) throw new Error("Expected Đọc hiểu unit 1.");
  const textSections = lesson.sections.filter((section) => section.category === "text");
  const sourceBlock = textSections[0]?.blocks[0];
  if (!sourceBlock) throw new Error("Expected the source weather forecast.");

  readerDocumentMock.mockClear();
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: textSections }}
   />,
  );
  const readers = readerDocumentMock.mock.calls.map(([document]) => document);
  const segments = readers.flatMap((reader) => reader.segments);

  expect(readers).toHaveLength(5);
  expect(readers.every((reader) => reader.sections.length === 1)).toBe(true);
  expect(segments[0]).toMatchObject({
   zh: sourceBlock.text,
   speechText: sourceBlock.text,
   vi: sourceBlock.translation,
  });
  expect(segments[0]?.speechText).toContain("-5℃");
  expect(markup).toContain("Bài 1/18");
  expect(markup).toContain("Nghe bài");
  expect(markup).not.toContain("Tùy chọn đọc &amp; nghe");
  expect(markup).toContain("text-warning");
  expect(markup).not.toContain("decoration-dotted");
  expect(markup).not.toContain(">Ngữ pháp<");
  for (const section of textSections) expect(markup).toContain(`id="${section.id}"`);
 });

 it("preserves Nhịp cầu narrative colons and their complete source translations", () => {
  const lesson = getTextbookLesson("nhip-cau", 1);
  if (!lesson) throw new Error("Expected Nhịp cầu lesson 1.");
  const section = lesson.sections.find((item) => item.category === "text");
  const paragraph = section?.blocks.find((block) => block.text.startsWith("邮包上的字"));
  if (!section || !paragraph) throw new Error("Expected the source narrative paragraph.");

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{ ...lesson, sections: [{ ...section, blocks: [paragraph] }] }}
   />,
  );
  const reader = readerDocumentMock.mock.calls.at(-1)?.[0];

  expect(reader?.segments).toHaveLength(1);
  expect(reader?.segments[0]).toMatchObject({
   zh: paragraph.text,
   speechText: paragraph.text,
   vi: paragraph.translation,
  });
  expect(reader?.segments[0]?.speaker).toBeUndefined();
  expect(markup).toContain("Bài 1/15");
  expect(markup).toContain(
   "Những chữ trên bưu kiện nguệch ngoạc, như đang nhảy múa kể cho tôi nghe:",
  );
 });

 it.each(
  getTextbookCatalog().filter((book) => book.lessons.some((lesson) => lesson.vocabCount > 0)),
 )(
  "renders $label vocabulary from the canonical lesson list as cards",
  (book) => {
   const lesson = getTextbookLesson(book.key, 1);
   if (!lesson) throw new Error(`Expected first lesson of ${book.key}.`);
   const section = lesson.sections.find((item) =>
    item.blocks.some(
     (block) =>
      block.type === "table" &&
      block.rows.length === lesson.vocab.length + 1 &&
      block.rows[1]?.includes(lesson.vocab[0]?.hanzi ?? ""),
    ),
   );
   if (!section) throw new Error(`Expected canonical vocabulary source for ${book.key}.`);
   const firstWord = lesson.vocab[0];
   if (!firstWord) throw new Error(`Expected vocabulary for ${book.key}.`);

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={getTextbookCatalog()}
     lesson={{ ...lesson, sections: [section] }}
    />,
   );

   expect(markup).toContain("Từ vựng bài này");
   expect(markup).toContain(`${lesson.vocab.length} từ chính`);
   expect(markup).toContain("Mở từ vựng");
   expect(markup).toContain(firstWord.hanzi);
   expect(markup).toContain("<ruby");
   expect(markup).toContain(
    `aria-description="Nhấn đúp để đọc từ chữ ${Array.from(firstWord.hanzi).find((character) => /\p{Script=Han}/u.test(character))}"`,
   );
   expect(markup).toContain(firstWord.hanviet || firstWord.pos);
   expect(markup).toContain(firstWord.meaning);
   expect(markup).toContain("max-h-80");
   expect(markup).not.toContain(">STT<");
  },
  15_000,
 );

 it.each(
  getTextbookCatalog().filter((book) => book.lessons.some((lesson) => lesson.vocabCount > 0)),
 )(
  "uses vocabulary cards for every vocabulary table in $label",
  (book) => {
   const lessonNumber =
    book.key === "tm2" ? 6 : book.key === "tm3" ? 10 : book.key === "nhip-cau" ? 2 : 1;
   const lesson = getTextbookLesson(book.key, lessonNumber);
   if (!lesson) throw new Error(`Expected vocabulary lesson for ${book.key}.`);
   mockParams = new URLSearchParams(`lesson=${lesson.number}&tab=vocab`);

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={getTextbookCatalog()}
     lesson={{
      ...lesson,
      sections: lesson.sections.filter((section) => section.category === "vocab"),
     }}
    />,
   );

   expect(markup.includes("<table")).toBe(false);
   expect(markup).toContain(`${lesson.vocab.length} từ`);
   if (book.key === "nhip-cau") {
    expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 西"');
    expect(markup).toContain("(thành phố) Tây An");
    expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 娘"');
    expect(markup).toContain("nhà mẹ đẻ (của phụ nữ đã lấy chồng)");
    expect(markup).toContain("nương gia");
    expect(markup).toContain('id="nhip-cau-lesson-02-source-54"');
    expect(markup).toContain('id="nhip-cau-lesson-02-source-506"');
   }
   if (book.key === "tm2")
    expect(markup.replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/g, "").replace(/<[^>]*>/g, "")).toContain(
     "公務艙",
    );
   if (book.key === "tm3") expect(markup).toContain(">Bài<");
  },
  15_000,
 );

 it("shows a word as the learner edited it and marks it", () => {
  const lesson = getTextbookLesson("tm3", 1);
  const word = lesson?.vocab.find(({ hanzi }) => hanzi === "注册");
  if (!lesson || !word) throw new Error("Expected 注册 in Business Chinese lesson 1.");
  mockParams = new URLSearchParams("lesson=1&tab=vocab");
  const render = () =>
   renderWorkspace(<BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />);
  expect(render()).not.toContain("Đã sửa");

  const editedAt = "2026-12-28T08:00:00.000Z";
  mockSettings = {
   wordEdits: { [word.wordId]: { hanviet: "chú sách mới", editedAt } },
   meaningEdits: { [word.id]: { wordId: word.wordId, meaning: "mở tài khoản", editedAt } },
  };
  const markup = render();
  expect(markup).toContain("chú sách mới");
  expect(markup).toContain("mở tài khoản");
  expect(markup.match(/Đã sửa/gu)).toHaveLength(1);
 });

 it("shows dictation-only review, pairs text questions in Bài khóa, and hides vocab/grammar/practice tabs for Nghe Hán ngữ 3", () => {
  const lesson = getTextbookLesson("nghe-han-ngu-3", 1);
  if (!lesson) throw new Error("Expected Lesson 1 of nghe-han-ngu-3.");
  const books = getTextbookCatalog().filter((book) => book.key === "nghe-han-ngu-3");

  mockParams = new URLSearchParams("lesson=1&tab=review");
  const reviewMarkup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={lesson} />,
  );

  expect(reviewMarkup).toContain("Ôn tập");
  expect(reviewMarkup).toContain("Nghe chép");
  expect(reviewMarkup).not.toContain("Luyện dịch");
  expect(reviewMarkup).not.toContain("Thẻ Flashcard");
  expect(reviewMarkup).not.toContain("Chép từ");
  expect(reviewMarkup).not.toContain(">Bài tập<");

  mockParams = new URLSearchParams("lesson=1&tab=notes");
  const notesMarkup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={lesson} />,
  );
  expect(notesMarkup).toContain("Ghi chú");
  expect(notesMarkup).not.toContain(">Bài tập<");

  mockParams = new URLSearchParams("lesson=1&tab=text");
  const textMarkup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={lesson} />,
  );
  expect(textMarkup).toContain("Bài khóa chính");
  expect(textMarkup).toContain("Bài tập bài khóa chính");
  expect(textMarkup).toContain("Bài tập Nghe mở rộng (1)");
  expect(textMarkup).toContain("Bài tập Nghe mở rộng (2)");
  expect(textMarkup).not.toContain("Nghe hiểu ngắn · Chọn đáp án (ABCD)");
  expect(textMarkup).not.toContain(">Bài tập<");

  mockParams = new URLSearchParams("lesson=1&tab=practice");
  const practiceFallbackMarkup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={lesson} />,
  );
  expect(practiceFallbackMarkup).toContain("Toàn bài");
  expect(practiceFallbackMarkup).toContain("Nghe hiểu ngắn · Chọn đáp án (ABCD)");
  expect(practiceFallbackMarkup).not.toContain(">Bài tập<");

  mockParams = new URLSearchParams("lesson=1&tab=vocab");
  const vocabFallbackMarkup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={lesson} />,
  );
  expect(vocabFallbackMarkup).toContain("Toàn bài");
  expect(vocabFallbackMarkup).not.toContain("Từ vựng");

  mockParams = new URLSearchParams("lesson=1&tab=grammar");
  const grammarFallbackMarkup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={lesson} />,
  );
  expect(grammarFallbackMarkup).toContain("Toàn bài");
  expect(grammarFallbackMarkup).not.toContain("Ngữ pháp");
 });

 it.each([true, false])(
  "preserves vocabulary card display settings and audio (%s)",
  (showDetails) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "nhip-cau");
   const lesson = getTextbookLesson("nhip-cau", 2);
   const section = lesson?.sections.find((item) => item.category === "vocab");
   const firstWord = lesson?.vocab[0];
   if (!book || !lesson || !section || !firstWord)
    throw new Error("Expected Nhịp cầu vocabulary cards.");
   mockParams = new URLSearchParams("lesson=2&tab=vocab");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: {
      ...DEFAULT_LESSON_DISPLAY_MODE,
      autoDetectPinyin: true,
      showPinyin: showDetails,
      showMeaning: showDetails,
      revealMode: "tap",
     },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace books={books} lesson={{ ...lesson, sections: [section] }} />,
   );

   expect(markup.includes("<table")).toBe(false);
   expect(markup.includes("<ruby")).toBe(showDetails);
   expect(markup.includes("nương gia")).toBe(showDetails);
   expect(markup.includes("nhà mẹ đẻ (của phụ nữ đã lấy chồng)")).toBe(showDetails);
   expect(markup.includes(firstWord.meaning)).toBe(showDetails);
   expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 娘"');
   expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 西"');
   expect(markup).toContain(
    `aria-description="Nhấn đúp để đọc từ chữ ${Array.from(firstWord.hanzi).find((character) => /\p{Script=Han}/u.test(character))}"`,
   );
   // The example sentence now sits behind a "Ví dụ" popover trigger instead of growing the card.
   expect(markup).toContain("Ví dụ<svg");
  },
 );

 it.each([true, false])(
  "preserves vocabulary expansion visibility with tap reveal enabled (%s)",
  (showDetails) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "nhip-cau");
   const lesson = getTextbookLesson("nhip-cau", 3);
   const section = lesson?.sections.find((item) => item.title.includes("词语搭配与扩展"));
   if (!book || !lesson || !section) throw new Error("Expected Nhịp cầu vocabulary expansion.");
   mockParams = new URLSearchParams("lesson=3&tab=vocab");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: {
      ...DEFAULT_LESSON_DISPLAY_MODE,
      autoDetectPinyin: true,
      showPinyin: showDetails,
      showMeaning: showDetails,
      revealMode: "tap",
     },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: section.blocks.slice(0, 5) }] }}
    />,
   );

   expect(markup.includes("<ruby")).toBe(showDetails);
   expect(markup.includes("định nhét vào")).toBe(showDetails);
   expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 打"');
   const sectionMarkup = markup.slice(markup.indexOf(`id="${section.id}"`));
   expect(sectionMarkup).not.toContain("Hiện pinyin");
   expect(sectionMarkup).not.toContain("Hiện nghĩa");
  },
 );

 it.each([
  { showAnswers: false, showMeaning: true },
  { showAnswers: true, showMeaning: false },
  { showAnswers: true, showMeaning: true },
 ])(
  "shows the answer translation only with both visibility settings enabled ($showAnswers/$showMeaning)",
  ({ showAnswers, showMeaning }) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "doc-hieu");
   const lesson = getTextbookLesson("doc-hieu", 4);
   const section = lesson?.sections.find((item) =>
    item.blocks.some((block) => block.text.startsWith("4. 满足")),
   );
   const exercise = section?.blocks.find((block) => block.text.startsWith("4. 满足"));
   if (!book || !lesson || !section || !exercise) throw new Error("Expected the Unit 4 exercise.");
   mockParams = new URLSearchParams("lesson=4&tab=practice");
   mockSettings = {
    bookDisplayModes: {
     [`static:${book.id}`]: { ...DEFAULT_LESSON_DISPLAY_MODE, showAnswers, showMeaning },
    },
   };

   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={books}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [exercise] }] }}
    />,
   );

   expect(markup.includes("Đáp ứng yêu cầu, làm cho yêu cầu được thực hiện")).toBe(
    showAnswers && showMeaning,
   );
  },
 );

 it.each([
  { unit: 1, promptCells: 3 },
  { unit: 8, promptCells: 12 },
 ])(
  "hides source answer columns while preserving prompt cells in unit $unit",
  ({ unit, promptCells }) => {
   const lesson = getTextbookLesson("doc-hieu", unit);
   if (!lesson) throw new Error(`Expected Đọc hiểu unit ${unit}.`);
   const section = lesson.sections.find((item) =>
    item.blocks.some((block) => block.answerColumnIndexes?.length),
   );
   const table = section?.blocks.find((block) => block.answerColumnIndexes?.length);
   if (!section || !table) throw new Error("Expected the source weather answer table.");
   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace
     books={getTextbookCatalog()}
     lesson={{ ...lesson, sections: [{ ...section, blocks: [table] }] }}
    />,
   );

   expect(markup).toContain("Hiện đáp án");
   expect(markup).toContain('aria-expanded="false"');
   expect(markup.match(/<td\b/g) ?? []).toHaveLength(promptCells);
   expect(markup).not.toContain("-5℃");
   expect(markup).not.toContain("-3℃");
  },
 );

 it("renders the ordered source document with tabs, ruby pinyin, and no connected content load", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm2", 2);
  if (!lesson) throw new Error("Expected Business Chinese lesson 2.");
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  const markup = renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);

  expect(markup).toContain("Toàn bài");
  expect(markup).toContain('aria-label="Các phần khác của bài học"');
  expect(markup).toContain("GIỚI THIỆU TỔNG QUAN");
  expect(markup).toContain("BÀI KHÓA CHÍNH");
  expect(markup.replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/g, "").replace(/<[^>]*>/g, "")).toContain(
   "电话会议",
  );
  expect(markup).toContain("Đoạn 1 /");
  expect(markup).toContain("Nghe bài");
  expect(markup).not.toContain("Tùy chọn đọc &amp; nghe");
  expect(markup.includes(`aria-label="${businessChineseMessages.tabsLabel}"`)).toBe(true);
  expect(markup).toContain(`role="tablist" aria-label="${businessChineseMessages.tabsLabel}"`);
  expect(markup).toContain('role="tab" aria-selected="true"');
  expect(markup).toContain('role="tabpanel"');
  expect(markup).not.toContain("lucide-panel-left-open");
  expect(markup).toContain("<ruby");
  expect(markup).toContain('lang="zh-CN"');
  expect(markup).toContain('lang="zh-Latn-pinyin"');
  expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ');
  expect(markup).not.toContain("Vậy là tôi đã xuất");
  expect(fetchSpy).not.toHaveBeenCalled();
  fetchSpy.mockRestore();
 });

 it("keeps inline exercise answers hidden while preserving pinyin and TTS for the prompt", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm2", 2);
  if (!lesson) throw new Error("Expected Business Chinese lesson 2.");
  const sourceSection = lesson.sections.find((section) =>
   section.blocks.some((block) => block.text.startsWith("这个设计图 ______")),
  );
  const sourceBlock = sourceSection?.blocks.find((block) =>
   block.text.startsWith("这个设计图 ______"),
  );
  if (!sourceSection || !sourceBlock) throw new Error("Expected the representative exercise.");
  const focusedLesson = {
   ...lesson,
   sections: [{ ...sourceSection, blocks: [sourceBlock] }],
  };

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={focusedLesson} />,
  );

  expect(markup).not.toContain("这个设计图画得很漂亮。");
  expect(markup).toContain("Hiện đáp án");
  expect(markup).toContain("<ruby");
  expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 这"');
 });

 it("pairs the separate lesson translation with each Chinese turn and excludes the speaker from TTS", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm2", 1);
  if (!lesson) throw new Error("Expected Business Chinese lesson 1.");
  const mainSection = lesson.sections.find((section) => section.title.includes("BÀI KHÓA CHÍNH"));
  const translationSection = lesson.sections.find((section) =>
   section.title.includes("DỊCH BÀI KHÓA"),
  );
  if (!mainSection || !translationSection) {
   throw new Error("Expected paired source and translation sections.");
  }
  const focusedLesson = {
   ...lesson,
   sections: [mainSection, translationSection],
  };

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={focusedLesson} />,
  );

  expect(markup).toContain("赵经理");
  expect(markup).toContain("Xin chào! Cho tôi hỏi có phải là Giám đốc Tôn không ạ?");
  expect(markup).not.toContain("DỊCH BÀI KHÓA");
  expect(markup).toContain("data-reader-segment=");
  expect(markup).toContain('aria-label="Đọc từ chữ 您"');
  expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 您"');
  expect(markup).not.toContain('aria-label="Đọc tiếng Trung: 赵经理： 您好！请问是孙经理吗？"');
  expect(markup).toContain("60%");
  expect(readerDocumentMock).toHaveBeenLastCalledWith(
   expect.objectContaining({
    segments: expect.arrayContaining([
     expect.objectContaining({
      zh: "您好！请问是孙经理吗？",
      speechText: "您好！请问是孙经理吗？",
      speaker: { label: "赵经理" },
      vi: "Xin chào! Cho tôi hỏi có phải là Giám đốc Tôn không ạ?",
     }),
    ]),
   }),
  );
  expect(markup).toContain('aria-label="Pinyin chữ 行 cần kiểm tra"');
  expect(markup).toContain("text-warning");
  expect(markup).not.toContain("decoration-dotted");
  expect(markup).not.toContain("Tùy chọn đọc &amp; nghe");
 });

 it("renders inline lesson translations with the same speaker and TTS structure", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm2", 3);
  if (!lesson) throw new Error("Expected Business Chinese lesson 3.");
  const mainSection = lesson.sections.find((section) => section.title.includes("BÀI KHÓA CHÍNH"));
  if (!mainSection) throw new Error("Expected the representative inline-translation section.");
  const focusedLesson = { ...lesson, sections: [mainSection] };

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={focusedLesson} />,
  );

  expect(markup).toContain("杜森");
  expect(markup).toContain(
   "Xin chào, tôi là Đỗ Sâm của Công ty Moore Mỹ, đây là danh thiếp của tôi.",
  );
  expect(markup).toContain('aria-label="Đọc từ chữ 您"');
  expect(markup).toContain('aria-description="Nhấn đúp để đọc từ chữ 您"');
  expect(readerDocumentMock).toHaveBeenLastCalledWith(
   expect.objectContaining({
    segments: expect.arrayContaining([
     expect.objectContaining({
      speechText: "您好，我是美国摩尔公司的杜森，这是我的名片。",
      speaker: { label: "杜森" },
      vi: "Xin chào, tôi là Đỗ Sâm của Công ty Moore Mỹ, đây là danh thiếp của tôi.",
     }),
    ]),
   }),
  );
  expect(markup).not.toContain(
   'aria-label="Đọc tiếng Trung: 杜森： 您好，我是美国摩尔公司的杜森，这是我的名片。"',
  );
 });

 it.each([
  { view: "notes", label: "Ghi chú" },
  { view: "translation", label: "Ôn tập" },
  { view: "dictation", label: "Ôn tập" },
  { view: "review", label: "Ôn tập" },
 ])("keeps the current $label module visible in compact navigation", ({ view, label }) => {
  const lesson = getTextbookLesson("nhip-cau", 1);
  if (!lesson) throw new Error("Expected Nhịp cầu lesson 1.");
  mockParams = new URLSearchParams(`lesson=1&tab=${view}`);
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />,
  );
  const selectedTab = markup.match(
   /<button\b[^>]*role="tab"[^>]*aria-selected="true"[^>]*>(.*?)<\/button>/u,
  )?.[1];
  expect(selectedTab).toContain(label);
  expect(markup.match(/role="tab"/gu)).toHaveLength(1);
  expect(markup).toContain('aria-label="Các phần khác của bài học"');
  expect(markup).not.toContain('aria-label="Đánh dấu bài học kỳ này"');
 });

 it("keeps a single reader toolbar beside module navigation before the document panel", () => {
  const lesson = getTextbookLesson("nhip-cau", 6);
  const section = lesson?.sections.find((item) => item.category === "text");
  if (!lesson || !section) throw new Error("Expected Nhịp cầu lesson 6 text.");
  mockParams = new URLSearchParams("lesson=6&tab=text");
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace
    books={getTextbookCatalog()}
    lesson={{
     ...lesson,
     sections: [{ ...section, audio: undefined, blocks: section.blocks.slice(0, 2) }],
    }}
   />,
  );
  const toolbar = markup.indexOf("data-reader-toolbar");
  expect(markup.match(/data-reader-toolbar/gu)).toHaveLength(1);
  expect(toolbar).toBeGreaterThan(markup.indexOf('role="tablist"'));
  expect(toolbar).toBeLessThan(markup.indexOf('role="tabpanel"'));
  // The section outline replaces the rate trigger; segment stepping stays hidden.
  expect(markup).toContain('aria-label="Mở mục lục đoạn"');
  expect(markup).not.toContain('aria-label="Tốc độ đọc"');
  expect(markup).not.toContain('aria-label="Đoạn sau"');
  expect(markup).not.toContain('aria-label="Tùy chọn đọc &amp; nghe"');
  expect(markup.match(/role="tab"/gu)).toHaveLength(1);
 });

 it("moves a recorded text tab's listening into one bar inside the document panel", () => {
  const lesson = getTextbookLesson("nhip-cau", 11);
  if (!lesson) throw new Error("Expected Nhịp cầu lesson 11.");
  mockParams = new URLSearchParams("lesson=11&tab=text");
  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson} />,
  );
  const tabpanel = markup.indexOf('role="tabpanel"');
  expect(markup.indexOf("data-reader-toolbar")).toBe(-1);
  expect(markup.indexOf('aria-label="Chọn đoạn băng nghe"')).toBeGreaterThan(tabpanel);
  expect(markup).toContain('aria-label="Tua lùi 2 giây"');
 });

 it("renders the notes tab content when tab=notes is active", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm2", 1);
  if (!lesson) throw new Error("Expected Business Chinese lesson 1.");

  vi.mocked(routerPushMock).mockClear();
  mockParams = new URLSearchParams("lesson=1&tab=notes");
  const markup = renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);

  expect(markup).toContain("Ghi chú");
  expect(markup).toContain("Chưa có ghi chú riêng cho bài này.");
  expect(markup).not.toContain("data-reader-segment=");
 });

 it("renders the review tab workspace when tab=review is active", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm2", 1);
  if (!lesson) throw new Error("Expected Business Chinese lesson 1.");

  vi.mocked(routerPushMock).mockClear();
  mockParams = new URLSearchParams("lesson=1&tab=review");
  const markup = renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);

  expect(markup).toContain("Ôn tập chủ động");
  expect(markup).toContain("Thẻ Flashcard");
  expect(markup).toContain("Ứng dụng ngữ cảnh");
 });

 it("renders the floating PiP active notice instead of the inline card when PiP is open", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm2", 1);
  if (!lesson) throw new Error("Expected Business Chinese lesson 1.");

  const pipSpy = vi.spyOn(pipHook, "useDocumentPip").mockReturnValue({
   isSupported: true,
   isOpen: true,
   pipWindow: null,
   openPip: vi.fn(),
   closePip: vi.fn(),
  });

  try {
   mockParams = new URLSearchParams("lesson=1&tab=review");
   const markup = renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);

   expect(markup).toContain("Đang ôn tập trong cửa sổ nổi");
   expect(markup).toContain("Đưa về trang này (Đóng cửa sổ nổi)");
   expect(markup).toContain('hidden=""');
  } finally {
   pipSpy.mockRestore();
  }
 });

 it("renders the vocab review CTA card when tab=vocab is active", () => {
  const books = getTextbookCatalogForBookKeys(["tm2", "tm3"]);
  const lesson = getTextbookLesson("tm2", 1);
  if (!lesson) throw new Error("Expected Business Chinese lesson 1.");

  vi.mocked(routerPushMock).mockClear();
  mockParams = new URLSearchParams("lesson=1&tab=vocab");
  const markup = renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);

  expect(markup).toContain("Ôn tập Flashcard");
 });
});

describe("textbook persisted settings and view", fullLessonRenderTimeout, () => {
 const displayBookKeys: TextbookLesson["bookKey"][] = ["nhip-cau", "doc-hieu"];

 it.each(displayBookKeys)("uses the saved display only for the matching book (%s)", (bookKey) => {
  const books = getTextbookCatalog();
  const book = books.find((item) => item.key === bookKey);
  const lesson = getTextbookLesson(bookKey, 1);
  if (!book || !lesson) throw new Error("Missing textbook fixture");
  const display = {
   ...DEFAULT_LESSON_DISPLAY_MODE,
   hanziSize: "lg",
  } satisfies LessonTextDisplaySettings;
  mockSettings = {
   bookDisplayModes: {
    [`static:${book.id}`]: bookKey === "nhip-cau" ? display : DEFAULT_LESSON_DISPLAY_MODE,
   },
  };
  readerDisplayMock.mockClear();
  renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);
  expect(
   readerDisplayMock.mock.calls.every(
    ([value]) => value.hanziSize === (bookKey === "nhip-cau" ? "lg" : "3xl"),
   ),
  ).toBe(true);
 });
 it.each(["lesson=1&tab=text", "lesson=1", "lesson=1&tab=removed"])(
  "honors explicit lesson/tab and validates the saved view for %s",
  (query) => {
   const books = getTextbookCatalog();
   const book = books.find((item) => item.key === "nhip-cau");
   const lesson = getTextbookLesson("nhip-cau", 1);
   if (!book || !lesson) throw new Error("Missing textbook fixture");
   mockSettings = {
    bookResume: { [`static:${book.id}`]: { lessonId: lesson.id, module: "vocab" } },
   };
   mockParams = new URLSearchParams(query);
   readerDocumentMock.mockClear();
   const markup = renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);
   if (mockParams.get("tab") === "text") {
    expect(
     readerDocumentMock.mock.calls.some(([document]) => document.id === `${lesson.id}:text`),
    ).toBe(true);
   } else {
    expect(markup).toContain(`>${businessChineseMessages.tabs.all}</button>`);
   }
  },
 );

 it("renders lesson immediately even when learning state is loading", () => {
  const books = getTextbookCatalog();
  const lesson = getTextbookLesson("nhip-cau", 2);
  if (!lesson) throw new Error("Missing textbook fixture");
  mockIsLoading = true;
  mockParams = new URLSearchParams("lesson=2&tab=text");
  readerDocumentMock.mockClear();

  const markup = renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);
  expect(markup).not.toContain('sr-only">Đang tải bài học');
  expect(
   readerDocumentMock.mock.calls.some(([document]) => document.id === `${lesson.id}:text`),
  ).toBe(true);
 });

 it("shows the loading state at once after another lesson is picked", () => {
  const lesson1 = getTextbookLesson("nhip-cau", 1);
  if (!lesson1) throw new Error("Missing textbook fixture");
  setPendingTextbookLesson("nhip-cau-lesson-02");
  try {
   const markup = renderWorkspace(
    <BusinessChineseStudyWorkspace books={getTextbookCatalog()} lesson={lesson1} />,
   );
   expect(markup).toContain('aria-busy="true"');
   expect(markup).not.toContain(lesson1.title);
  } finally {
   clearPendingTextbookLesson();
  }
 });

 it("renders the lesson the route passed; lesson content is never resolved in the browser", () => {
  const books = getTextbookCatalog();
  const lesson1 = getTextbookLesson("nhip-cau", 1);
  if (!lesson1) throw new Error("Missing textbook fixture");
  mockParams = new URLSearchParams("lesson=2&tab=text");
  readerDocumentMock.mockClear();

  renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson1} />);
  expect(
   readerDocumentMock.mock.calls.some(([document]) => document.id === `${lesson1.id}:text`),
  ).toBe(true);
 });

 it("omits TTS toolbar and double-click TTS in listening sections that have real audio", () => {
  const books = getTextbookCatalog();
  const lesson = getTextbookLesson("nghe-han-ngu-3", 1);
  if (!lesson) throw new Error("Expected Nghe Hán ngữ 3 lesson 1.");
  mockParams = new URLSearchParams("lesson=1&tab=text");

  const markup = renderWorkspace(<BusinessChineseStudyWorkspace books={books} lesson={lesson} />);
  expect(markup).toContain("<audio");
  expect(markup).not.toContain("Nghe bài");
  expect(markup).not.toContain("Nhấn đúp để đọc từ chữ");
 });

 it("disables double-click TTS only in recorded sections on mixed-audio text tabs", () => {
  const books = getTextbookCatalog();
  const baseLesson = getTextbookLesson("tm3", 1);
  if (!baseLesson) throw new Error("Expected Hán thương mại 3 lesson 1.");
  const textSections = baseLesson.sections.filter((section) => section.category === "text");
  const recordedSection = textSections.find((section) => Boolean(section.audio));
  if (!recordedSection) throw new Error("Expected a recorded text section.");
  const unrecordedSection = {
   ...recordedSection,
   id: `${recordedSection.id}-tts-fallback`,
   title: "Fallback text without audio",
   audio: undefined,
   blocks: recordedSection.blocks.slice(0, 1).map((block) => ({
    ...block,
    id: `${block.id}-tts-fallback`,
   })),
  };
  const mixedLesson = {
   ...baseLesson,
   sections: [recordedSection, unrecordedSection],
  };
  mockParams = new URLSearchParams("lesson=1&tab=text");

  const markup = renderWorkspace(
   <BusinessChineseStudyWorkspace books={books} lesson={mixedLesson} />,
  );
  const recordedMarkup =
   markup.match(
    new RegExp(`<section[^>]*data-reader-section="${recordedSection.id}"[\\s\\S]*?</section>`),
   )?.[0] ?? "";
  const unrecordedMarkup =
   markup.match(
    new RegExp(`<section[^>]*data-reader-section="${unrecordedSection.id}"[\\s\\S]*?</section>`),
   )?.[0] ?? "";

  expect(recordedMarkup).not.toBe("");
  expect(recordedMarkup).not.toContain("Nhấn đúp để đọc từ chữ");
  expect(unrecordedMarkup).toContain("Nhấn đúp để đọc từ chữ");
 });
});
