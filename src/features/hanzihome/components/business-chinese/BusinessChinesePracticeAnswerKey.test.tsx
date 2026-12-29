import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./BusinessChineseText", () => ({
 BusinessChineseText: ({ text }: { text: string }) => <span>{text}</span>,
 SpeakableBusinessChineseText: ({ text }: { text: string }) => <span>{text}</span>,
}));

import { DEFAULT_LESSON_DISPLAY_MODE } from "@/features/hanzihome/components/lesson-overview/types";
import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";
import { loadAppMessages } from "@/i18n/messages";
import {
 BusinessChinesePracticeAnswerKey,
 extractPracticeAnswerGroups,
} from "./BusinessChinesePracticeAnswerKey";

const messages = await loadAppMessages("vi");

describe("BusinessChinesePracticeAnswerKey", () => {
 const lesson = getTextbookLesson("nhip-cau", 11);
 if (!lesson) throw new Error("Lesson 11 not found");
 const practiceSections = lesson.sections.filter((section) => section.category === "practice");

 it("collects answer tables and keyed exercises while hiding question columns and unkeyed groups", () => {
  const groups = extractPracticeAnswerGroups(practiceSections, []);
  expect(groups.length).toBeGreaterThan(0);

  // Table group (一) hides the prompt column "Từ" and keeps STT + answer columns
  const firstGroup = groups[0];
  expect(firstGroup?.tables[0]?.headers).toEqual(["STT", "Gợi ý từ đồng nghĩa", "Nghĩa gợi ý"]);

  // Group (四) has no answer keys in the textbook, so it is omitted
  expect(groups.some((group) => group.title.includes("(四)"))).toBe(false);

  // Group (五) collects paired fill-in-the-blank answers
  const fillGroup = groups.find((group) => group.title.includes("(五)"));
  expect(fillGroup?.lines.length).toBeGreaterThan(0);
 });

 it("renders only answers and section titles without exercise prompt text", () => {
  const html = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <BusinessChinesePracticeAnswerKey
     sections={practiceSections}
     displayMode={DEFAULT_LESSON_DISPLAY_MODE}
     canonicalVocabularyTableIds={[]}
    />
   </NextIntlClientProvider>,
  );

  // Table answer header & fill-in answer are visible
  expect(html).toContain("Gợi ý từ đồng nghĩa");
  expect(html).toContain("还没有经过检验");
  // Question prompt column / prompt stem are hidden
  expect(html).not.toContain(">Từ<");
  expect(html).not.toContain("这些产品____");
  expect(html).not.toContain("Hiện đáp án");
 });
});
