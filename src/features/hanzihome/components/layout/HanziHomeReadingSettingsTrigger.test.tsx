import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import readerStudyMessages from "../../../../../messages/vi/reader-study.json";
import type { useLearningState } from "@/features/hanzihome/hooks/useLearningState";

const { mockLearningState } = vi.hoisted(() => ({
 mockLearningState: {
  state: {
   settings: {},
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

vi.mock("@/features/hanzihome/HanziHomeReadingSettingsSection", () => ({
 HanziHomeReadingQuickSettingsMenu: () => <div>Desktop reader menu</div>,
}));

vi.mock("@/components/ui/overlays/dropdown-menu", () => {
 const passthrough = ({ children }: { children?: ReactNode }) => children;
 return {
  DropdownMenu: passthrough,
  DropdownMenuContent: passthrough,
  DropdownMenuItem: passthrough,
  DropdownMenuSeparator: () => null,
  DropdownMenuTrigger: passthrough,
 };
});

vi.mock("@/components/ui/overlays/dialog", () => {
 const passthrough = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
 return {
  Dialog: passthrough,
  DialogBody: passthrough,
  DialogContent: passthrough,
  DialogFooter: passthrough,
  DialogHeader: passthrough,
  DialogTitle: passthrough,
 };
});

import { HanziHomeReadingSettingsTrigger } from "./HanziHomeReadingSettingsTrigger";

describe("HanziHomeReadingSettingsTrigger", () => {
 it("uses one dialog control surface through tablet layouts and keeps the wide desktop menu separate", () => {
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider
    locale="vi"
    messages={{ Reader: { study: readerStudyMessages } }}
    timeZone="Asia/Ho_Chi_Minh"
   >
    <HanziHomeReadingSettingsTrigger />
   </NextIntlClientProvider>,
  );

  expect(markup).toContain("xl:hidden");
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain("Phông chữ");
  expect(markup).toContain('aria-label="Phông chữ"');
  expect(markup).toContain('aria-label="Cỡ chữ"');
  expect(markup).toContain("Cỡ chữ");
  expect(markup).toContain("Cách mở nội dung");
  expect(markup).toContain("Hiển thị");
  expect(markup).toContain("Tự nhận diện pinyin");
  expect(markup).toContain("Từ ly hợp");
  expect(markup).not.toContain("Reader.study.chrome.tools.autoPinyin");
  expect(markup).toContain("Mở cài đặt đọc đầy đủ");
  expect(markup).toContain("hidden xl:block");
  expect(markup).toContain("Desktop reader menu");
 });
});
