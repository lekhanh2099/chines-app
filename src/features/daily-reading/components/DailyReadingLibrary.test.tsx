import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReaderServices } from "@/features/reader/runtime/reader-services";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({
  supabase: {},
  userId: "user-1",
  isResolved: true,
 }),
}));

import type { AppLocale } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";
import { defaultDailyReadingSettings } from "@/features/daily-reading/model/daily-reading.settings";
import {
 dailyReadingSchema,
 type DailyReading,
} from "@/features/daily-reading/model/daily-reading.schemas";

const sampleReading: DailyReading = dailyReadingSchema.parse({
 schemaVersion: "2.0.0",
 id: "sample-reading-1",
 publishedDate: "2026-11-05",
 capturedAt: "2026-11-05T12:00:00.000Z",
 releaseKind: "manual",
 provenance: "source-captured",
 estimatedMinutes: 5,
 source: {
  url: "https://example.com/article-1",
  publisher: "China News",
  titleZh: "中越经贸合作迎来新发展",
  publishedAt: "2026-11-05T10:00:00.000Z",
  capturedAt: "2026-11-05T12:00:00.000Z",
 },
 article: {
  fingerprint: "1234abcd",
  titleZh: "中越经贸合作迎来新发展",
  hanCharacterCount: 90,
  paragraphs: [
   {
    id: "p-1",
    order: 1,
    zh: "随着区域经济一体化推进，中越两国经贸往来日益频繁。",
   },
   {
    id: "p-2",
    order: 2,
    zh: "双方在数字经济、绿色能源等新兴产业领域展现出广阔合作空间。",
   },
   {
    id: "p-3",
    order: 3,
    zh: "两国产业界正共同构建更加韧性的产业链与供应链合作格局。",
   },
  ],
 },
 classification: {
  targetLevel: "HSK4",
  topic: "society",
  estimatedLevel: null,
 },
 enrichment: {
  translation: {
   status: "ready",
   updatedAt: "2026-11-05T12:05:00.000Z",
   generatedBy: null,
   data: {
    titleVi: "Hợp tác kinh tế thương mại Trung - Việt đón bước phát triển mới",
    whyWorthReadingVi: "Bài viết phù hợp cho người học tiếng Trung thương mại.",
    adaptationNoticeVi: "",
    paragraphs: [
     {
      paragraphId: "p-1",
      vi: "Cùng với thúc đẩy liên kết kinh tế khu vực, giao lưu thương mại hai nước ngày càng sôi động.",
      roleVi: "main",
     },
     {
      paragraphId: "p-2",
      vi: "Đôi bên thể hiện không gian hợp tác rộng mở trong các ngành mới như kinh tế số, năng lượng xanh.",
      roleVi: "main",
     },
     {
      paragraphId: "p-3",
      vi: "Giới công nghiệp hai nước đang cùng xây dựng chuỗi cung ứng bền bỉ hơn.",
      roleVi: "main",
     },
    ],
   },
  },
  vocabulary: {
   status: "ready",
   updatedAt: "2026-11-05T12:05:00.000Z",
   generatedBy: null,
   data: {
    items: [
     {
      id: "v1",
      order: 1,
      hanzi: "经贸",
      meaningVi: "kinh tế và thương mại",
      meaningInContextVi: "hợp tác kinh tế thương mại",
      categoryVi: "Kinh tế",
     },
     {
      id: "v2",
      order: 2,
      hanzi: "合作",
      meaningVi: "hợp tác",
      meaningInContextVi: "hợp tác đôi bên",
      categoryVi: "Quan hệ",
     },
    ],
   },
  },
  grammar: {
   status: "idle",
  },
  questions: {
   status: "idle",
  },
 },
});

vi.mock("@/i18n/navigation", () => ({
 Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
 useRouter: () => ({ push: vi.fn() }),
 usePathname: () => "/daily-reading",
}));

vi.mock("next/navigation", () => ({
 useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/features/daily-reading/services/daily-reading.client", () => ({
 useDailyReadingLibrary: () => ({
  items: [sampleReading],
  captureRuns: [],
  enrichmentRuns: [],
 }),
 useDailyReadingSettings: () => ({
  settings: defaultDailyReadingSettings,
  update: vi.fn(),
 }),
 captureDailyReadingNow: vi.fn(),
 captureDailyReadingFromUrlNow: vi.fn(),
 saveManualDailyReadingText: vi.fn(),
}));

vi.mock("@/features/hanzihome/hooks/useLearningState", () => ({
 useLearningState: () => ({
  state: {
   settings: {
    lessonTextDisplayMode: { showPinyin: true, showMeaning: true },
   },
  },
 }),
}));

vi.mock("@/features/speech/MandarinTtsProvider", () => ({
 useMandarinReaderSpeechService: () => ({
  speak: vi.fn(),
  stop: vi.fn(),
  prepare: vi.fn(),
 }),
 useMandarinTtsControls: () => ({
  isSpeaking: false,
  isLoading: false,
  speakingRequestText: null,
  stop: vi.fn(),
 }),
 useSharedMandarinTts: () => ({
  speakSequence: vi.fn(),
 }),
}));

vi.mock("@/features/reading/hooks/useReaderPronunciation", () => ({
 useReaderPronunciation: () => new Map(),
}));

vi.mock("@/features/reader/runtime/reader-context", async (importOriginal) => ({
 ...(await importOriginal()),
 useReaderCommands: () => ({ stop: vi.fn() }),
}));

vi.mock("@/features/hanzihome/reader-adapters/LessonReaderTools", () => ({
 LessonReaderHeaderSettings: () => null,
}));

vi.mock("@/features/reader/components/Reader", () => ({
 Reader: ({ services }: { services?: ReaderServices }) => {
  const content = (
   <div
    data-testid="reader-mock"
    data-has-annotations={Boolean(services?.annotations) ? "true" : "false"}
    data-compact-toolbar={
     services?.toolbar?.hideAdvancedTools && services?.toolbar?.hideSegmentNavigation
      ? "true"
      : "false"
    }
   >
    Reader Mock
   </div>
  );
  return services?.renderReader ? services.renderReader({ content, toolbar: null }) : content;
 },
}));

vi.mock("@/features/daily-reading/components/DailyReadingNoteCard", () => ({
 DailyReadingNoteCard: () => <div data-testid="note-card-mock">Note Card Mock</div>,
}));

import { DailyReadingNewsList } from "./DailyReadingNewsList";
import { DailyReadingLibrary, DailyReadingView } from "./DailyReadingLibrary";

describe("DailyReadingLibrary UI enhancements", () => {
 const locale: AppLocale = "vi";
 const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
 });

 it("renders the library tab with compact action bar, search input, and article count", async () => {
  const messages = await loadAppMessages(locale);
  const markup = renderToStaticMarkup(
   <QueryClientProvider client={queryClient}>
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <DailyReadingLibrary />
    </NextIntlClientProvider>
   </QueryClientProvider>,
  );

  expect(markup).toContain('role="tablist"');
  expect(markup).not.toContain("hanzihome-liquid-toolbar");
  expect(markup).toContain(messages.DailyReading.manualFetch.title);
  expect(markup).toContain(messages.DailyReading.actions.findNewArticle);
  expect(markup).toContain('href="/daily-reading?view=news"');
  expect(markup).not.toContain('id="manual-fetch-level"');
  expect(markup).not.toContain('id="manual-fetch-url-input"');
  expect(markup).not.toContain(messages.DailyReading.shortcut.run);
  expect(markup).toContain(messages.DailyReading.management.deleteAll);
  expect(markup).toContain("Tìm bài đọc...");
  expect(markup).toContain("1 bài");
  expect(markup).toContain("中越经贸合作迎来新发展");
 });

 it("keeps headlines external and offers lesson capture only for Chinese sources", async () => {
  const messages = await loadAppMessages(locale);
  const news = {
   tech: [
    {
     title: "中文科技新闻",
     summary: "研究人员介绍了新技术。",
     imageUrl: "https://img.ithome.com/lead.jpg",
     url: "https://www.ithome.com/example",
     publishedAt: "2026-11-05T10:00:00.000Z",
     publisher: "IT之家",
     section: "tech",
    },
    {
     title: "第二篇新闻",
     summary: "",
     imageUrl: "https://img.ithome.com/second.jpg",
     url: "https://www.ithome.com/second",
     publishedAt: "2026-11-05T09:00:00.000Z",
     publisher: "IT之家",
     section: "tech",
    },
   ],
   ai: [],
   world: [],
   failed: 1,
  };
  const renderNews = (language: string) =>
   renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <DailyReadingNewsList news={news} language={language} />
    </NextIntlClientProvider>,
   );
  const chinese = renderNews("zh");
  expect(chinese).toContain(
   'href="https://www.ithome.com/example" target="_blank" rel="noreferrer"',
  );
  expect(chinese).toContain("研究人员介绍了新技术。");
  expect(chinese).toContain('src="https://img.ithome.com/lead.jpg"');
  expect(chinese).toContain("第二篇新闻");
  expect(chinese).not.toContain("second.jpg");
  expect(chinese).toContain(messages.DailyReading.news.study);
  expect(chinese).toContain(messages.DailyReading.news.retry);
  expect(chinese).not.toContain(messages.DailyReading.shortcut.run);
  expect(renderNews("vi")).not.toContain(messages.DailyReading.news.study);
  expect(renderNews("en")).not.toContain(messages.DailyReading.news.study);
 });

 it("renders DailyReadingView with a flat tab bar and only the compact header back action", async () => {
  const messages = await loadAppMessages(locale);
  const markup = renderToStaticMarkup(
   <QueryClientProvider client={queryClient}>
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <DailyReadingView id="sample-reading-1" onBack={vi.fn()} />
    </NextIntlClientProvider>
   </QueryClientProvider>,
  );

  expect(markup).toContain('role="tablist"');
  expect(markup).not.toContain("hanzihome-liquid-toolbar");
  // The compact article header keeps the back action without duplicating it in the tabs.
  expect(markup.split(messages.DailyReading.document.back)).toHaveLength(2);
  // Before the viewport is measured only the active tab is shown; the rest are in the overflow menu.
  expect(markup).toContain(messages.DailyReading.tabs.reader);
  expect(markup).toContain(`aria-label="${messages.BusinessChinese.moreSectionsLabel}"`);
  expect(markup).toContain('data-has-annotations="true"');
  expect(markup).toContain('data-compact-toolbar="true"');
 });
});
