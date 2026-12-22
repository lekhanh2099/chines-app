import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ReaderPronunciationSessionProvider } from "@/features/hanzihome/reader-adapters/reader-pronunciation-session";
import { GlyphBudgetProvider } from "@/features/reader/components/glyph-budget";
import { cookReaderData } from "@/features/reader/model/cook-reader-data";
import { ReaderProvider } from "@/features/reader/runtime/ReaderProvider";
import { loadAppMessages } from "@/i18n/messages";
import { BusinessChineseText } from "./BusinessChineseText";

type LessonTextProps = ComponentProps<typeof BusinessChineseText>;

async function renderText(glyphBudget: number, props: LessonTextProps) {
 const messages = await loadAppMessages("vi");
 return renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   <ReaderPronunciationSessionProvider>
    <ReaderProvider content={cookReaderData([])}>
     <GlyphBudgetProvider value={glyphBudget}>
      <BusinessChineseText {...props} />
     </GlyphBudgetProvider>
    </ReaderProvider>
   </ReaderPronunciationSessionProvider>
  </NextIntlClientProvider>,
 );
}

const visibleText = (html: string) =>
 html.replace(/<rt[^>]*>.*?<\/rt>/gu, "").replace(/<[^>]+>/gu, "");
const hanziStyle = (html: string) => html.match(/lang="zh-CN"[^>]*style="([^"]+)"/u)?.[1];
const structure = (html: string) => html.match(/data-practice-blank|role="heading"/gu);

const texts: LessonTextProps[] = [
 { pronunciationId: "chinese-line", text: "你好，请坐。", learnerContent: true },
 { pronunciationId: "title", text: "生词", variant: "sectionTitle", learnerContent: true },
 { pronunciationId: "mixed", text: "Dùng 把 trước tân ngữ", learnerContent: true },
 { pronunciationId: "compact-mixed", text: "Dùng 把 trước tân ngữ", compactHanzi: true },
 { pronunciationId: "blank", text: "我___去。", learnerContent: true },
];

describe("BusinessChineseText", () => {
 it.each(texts)("shows $pronunciationId plain until the learner comes near it", async (props) => {
  const complete = await renderText(1, props);
  const plain = await renderText(0, props);

  expect(complete).toContain("<ruby");
  expect(plain).not.toContain("<ruby");
  expect(visibleText(plain)).toBe(visibleText(complete));
  expect(hanziStyle(plain)).toBeDefined();
  expect(hanziStyle(plain)).toBe(hanziStyle(complete));
  expect(structure(plain)).toEqual(structure(complete));
 });
});
