import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ReaderPronunciationSessionProvider } from "@/features/hanzihome/reader-adapters/reader-pronunciation-session";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { defaultTextbookDisplaySettings } from "@/features/hanzihome/utils/learning-state";
import { WaitingBlocks } from "@/features/reader/components/glyph-budget";
import { cookReaderData } from "@/features/reader/model/cook-reader-data";
import { ReaderProvider } from "@/features/reader/runtime/ReaderProvider";
import { MandarinTtsProvider } from "@/features/speech/MandarinTtsProvider";
import { loadAppMessages } from "@/i18n/messages";
import { BusinessChineseSection } from "./BusinessChineseSection";

vi.mock("@/i18n/navigation", () => ({ Link: "a" }));

const practice: TextbookLesson["sections"][number] = {
 id: "practice",
 title: "Bài tập",
 category: "practice",
 blocks: [
  { id: "heading", type: "subheading", text: "判断对错", rows: [] },
  {
   id: "blank",
   type: "paragraph",
   text: "我___去。 → 不",
   rows: [],
   translation: "Tôi không đi.",
  },
  { id: "choice", type: "paragraph", text: "他是？ A. 老师 B. 学生 → Đáp án: B", rows: [] },
  {
   id: "table",
   type: "table",
   text: "判断",
   rows: [
    ["Câu", "Đáp án"],
    ["他是学生", "Đúng vậy"],
   ],
   answerColumnIndexes: [1],
  },
 ],
};

async function renderSection(showMeaning: boolean, waiting: boolean) {
 const messages = await loadAppMessages("vi");
 const section = (
  <BusinessChineseSection
   section={practice}
   displayMode={{ ...defaultTextbookDisplaySettings, showAnswers: false, showMeaning }}
   translations={new Map()}
   canonicalVocabularyTableIds={[]}
  />
 );
 return renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   <MandarinTtsProvider>
    <ReaderPronunciationSessionProvider>
     <ReaderProvider content={cookReaderData([])}>
      {waiting ? <WaitingBlocks>{section}</WaitingBlocks> : section}
     </ReaderProvider>
    </ReaderPronunciationSessionProvider>
   </MandarinTtsProvider>
  </NextIntlClientProvider>,
 );
}

const anchors = (html: string) =>
 [...html.matchAll(/data-textbook-block="([^"]+)"/gu)].map(([, id]) => id);

describe("lesson blocks that wait for the learner", () => {
 it("keep the anchors and the questions of the complete blocks, without answers", async () => {
  const complete = await renderSection(false, false);
  const waiting = await renderSection(false, true);

  expect(anchors(waiting)).toEqual(expect.arrayContaining(anchors(complete)));
  for (const id of ["blank", "choice"]) expect(waiting).toContain(`id="${id}"`);
  for (const question of ["他是？", "A. 老师", "他是学生"]) {
   expect(waiting.replace(/<[^>]+>/gu, "")).toContain(question);
  }
  expect(waiting).not.toContain("<button");
  for (const hidden of ["不", "Đáp án: B", "Đúng vậy", "Tôi không đi."]) {
   expect(waiting).not.toContain(hidden);
  }
 });

 it("keep their headings for screen readers", async () => {
  const heading = '<div role="heading" aria-level="3" aria-label="判断对错">';
  expect(await renderSection(false, false)).toContain(heading);
  expect(await renderSection(false, true)).toContain(heading);
 });

 it("show the meaning of a block while meanings are on", async () => {
  expect(await renderSection(true, true)).toContain("Tôi không đi.");
 });
});
