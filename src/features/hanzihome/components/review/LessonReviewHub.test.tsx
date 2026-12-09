import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import businessChineseMessages from "../../../../../messages/vi/business-chinese.json";
import { LessonReviewHub } from "./LessonReviewHub";
import { dictationSourcesToPipItems } from "./vocab-hub-custom";

vi.mock("next/dynamic", () => ({
 default: () => () => null,
}));

function renderHub(element: ReactNode) {
 return renderToStaticMarkup(
  <NextIntlClientProvider
   locale="vi"
   timeZone="Asia/Ho_Chi_Minh"
   messages={{ BusinessChinese: businessChineseMessages }}
  >
   {element}
  </NextIntlClientProvider>,
 );
}

describe("LessonReviewHub", () => {
 it("renders nothing when no review mode has content", () => {
  const html = renderHub(createElement(LessonReviewHub, { lessonTitle: "Empty lesson" }));
  expect(html).toBe("");
 });

 it("renders only the modes whose content exists and hides unavailable ones", () => {
  const sentenceItems = dictationSourcesToPipItems([
   {
    id: "text-1",
    label: "Bài khóa",
    entries: [{ id: "s1", zh: "你好，欢迎光临。", vi: "Xin chào, hoan nghênh quý khách." }],
   },
  ]);

  const html = renderHub(
   createElement(LessonReviewHub, {
    lessonTitle: "Bài kiểm tra",
    sentenceDictationItems: sentenceItems,
    translationCount: 2,
    dictationCount: 1,
    translationContent: createElement("div", null, "Translation panel"),
    dictationContent: createElement("div", null, "Dictation panel"),
    pip: {
     isOpen: false,
     onToggle: vi.fn(),
     onClose: vi.fn(),
    },
   }),
  );

  expect(html).toContain("Luyện dịch");
  expect(html).toContain("Nghe chép");
  expect(html).toContain("Translation panel");
  expect(html).toContain("Cửa sổ nổi (PiP)");
  expect(html).not.toContain("Thẻ Flashcard");
  expect(html).not.toContain("Chép từ");
  expect(html).not.toContain("Ứng dụng ngữ cảnh");
 });

 it("renders dictation mode directly when requested", () => {
  const html = renderHub(
   createElement(LessonReviewHub, {
    lessonTitle: "Bài kiểm tra",
    mode: "dictation",
    translationContent: createElement("div", null, "Translation panel"),
    dictationContent: createElement("div", null, "Dictation panel"),
   }),
  );

  expect(html).toContain("Dictation panel");
  expect(html).not.toContain("Translation panel");
 });
});
