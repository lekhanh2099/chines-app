import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { loadAppMessages } from "@/i18n/messages";
import { BusinessChineseBookSelector } from "@/features/hanzihome/components/business-chinese/BusinessChineseBookSelector";
import { buildTextbookHref } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { getStudyTextbookCatalog } from "@/features/hanzihome/static-json/textbook-catalog";
import { emptyLearningState } from "@/features/hanzihome/utils/learning-state";

import { resolveLastStudiedTextbookHref } from "./HanziHomeTextbookEntry";

vi.mock("@/i18n/navigation", () => ({
 useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

let mockLearningState = emptyLearningState;
const mockUpdateSettings = vi.fn();

vi.mock("@/features/hanzihome/hooks/useLearningState", () => ({
 useLearningState: () => ({
  state: mockLearningState,
  isLoading: false,
  updateSettings: mockUpdateSettings,
 }),
}));

vi.mock("@/components/ui/overlays/dropdown-menu", () => ({
 DropdownMenu: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
 DropdownMenuTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
 DropdownMenuContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
 DropdownMenuGroup: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
 DropdownMenuLabel: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
 DropdownMenuItem: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
 DropdownMenuSeparator: () => <hr />,
}));

describe("resolveLastStudiedTextbookHref", () => {
 it("falls back to the first study textbook when no book history is stored", () => {
  const textbooks = getStudyTextbookCatalog();
  const [first] = textbooks;
  expect(first).toBeDefined();
  if (!first) return;
  const href = resolveLastStudiedTextbookHref(textbooks, emptyLearningState.settings);
  expect(href).toBe(buildTextbookHref(first.key, first.lessons[0]?.number ?? 1));
 });

 it("resumes the most recently studied textbook, lesson and tab", () => {
  const textbooks = getStudyTextbookCatalog();
  const nhipCau = textbooks.find((book) => book.key === "nhip-cau");
  const targetLesson = nhipCau?.lessons.find((item) => item.number === 5);
  expect(nhipCau).toBeDefined();
  expect(targetLesson).toBeDefined();
  if (!nhipCau || !targetLesson) return;

  const href = resolveLastStudiedTextbookHref(textbooks, {
   ...emptyLearningState.settings,
   bookLastStudiedAt: {
    "static:hanyu-q2-shang": "2026-10-01T08:00:00.000Z",
    [`static:${nhipCau.id}`]: "2026-12-01T09:00:00.000Z",
   },
   bookResume: {
    [`static:${nhipCau.id}`]: {
     lessonId: targetLesson.id,
     module: "text",
    },
   },
  });

  expect(href).toBe("/hsk/nhip-cau-han-ngu?lesson=5&tab=text");
 });
});

describe("BusinessChineseBookSelector", () => {
 it("renders grouped Hanyu, Boya and specialized textbooks in the header selector", async () => {
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <BusinessChineseBookSelector
     currentBookKey="nhip-cau"
     currentBookLabel="Nhịp cầu Hán ngữ"
     focusModeEnabled={false}
    />
   </NextIntlClientProvider>,
  );

  expect(markup).toContain(`aria-label="${messages.BusinessChinese.bookSelectLabel}"`);
  expect(markup).toContain(messages.Common.library.groups.hanyu.title);
  expect(markup).toContain(messages.Common.library.groups.boya.title);
  expect(markup).toContain(messages.Common.library.filters.specialized);
  expect(markup).toContain("Hán thương mại 3");
  expect(markup).toContain("Nhịp cầu Hán ngữ");
  expect(markup).toContain("Đọc hiểu");
  expect(markup).toContain("Khẩu ngữ Trung cấp 1");
  expect(markup).toContain(`aria-label="${messages.BusinessChinese.pinBook}"`);
 });

 it("shows pinned textbooks in a dedicated top group with unpin controls", async () => {
  mockLearningState = {
   ...emptyLearningState,
   settings: {
    ...emptyLearningState.settings,
    pinnedBooks: ["tm3", "nhip-cau"],
   },
  };
  try {
   const messages = await loadAppMessages("vi");
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <BusinessChineseBookSelector
      currentBookKey="tm3"
      currentBookLabel="Hán thương mại 3"
      focusModeEnabled={false}
     />
    </NextIntlClientProvider>,
   );

   const pinnedHeading = messages.BusinessChinese.pinnedBooksCount.replace("{count}", "2");
   expect(markup).toContain(pinnedHeading);
   expect(markup.indexOf(pinnedHeading)).toBeLessThan(
    markup.indexOf(messages.Common.library.groups.hanyu.title),
   );
   expect(markup).toContain(`aria-label="${messages.BusinessChinese.unpinBook}"`);
  } finally {
   mockLearningState = emptyLearningState;
  }
 });
});
