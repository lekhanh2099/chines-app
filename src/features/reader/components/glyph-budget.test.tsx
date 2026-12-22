import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { loadAppMessages } from "@/i18n/messages";
import {
 analyzeContextualPronunciation,
 getContextualReadingUnits,
} from "@/lib/pronunciation/contextual-pronunciation";
import { GlyphBudgetProvider, splitGlyphBudget } from "./glyph-budget";
import { Reader } from "./Reader";

describe("glyph budget", () => {
 it("hands each text the budget that the texts before it leave", () => {
  expect(splitGlyphBudget(5, ["你好", "abc", "中国人", "再见"])).toEqual([5, 3, 3, 0]);
 });

 it("keeps every text complete when nothing limits it", () => {
  const unlimited = Number.POSITIVE_INFINITY;
  expect(splitGlyphBudget(unlimited, ["你好", "再见"])).toEqual([unlimited, unlimited]);
 });

 it("renders reader segments past the budget as plain text at the same anchors", async () => {
  const messages = await loadAppMessages("vi");
  const data = [
   { id: "first", zh: "你好。" },
   { id: "second", zh: "再见。" },
  ];
  const analyses = data.map((segment) => analyzeContextualPronunciation({ text: segment.zh }));
  const html = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <GlyphBudgetProvider value={2}>
     <Reader
      data={data}
      services={{
       pronunciationReview: {
        analyses: new Map(analyses.map((analysis, index) => [data[index].id, analysis])),
        readingUnitsBySegmentId: new Map(
         analyses.map((analysis, index) => [data[index].id, getContextualReadingUnits(analysis)]),
        ),
        onInspect: () => undefined,
       },
      }}
     />
    </GlyphBudgetProvider>
   </NextIntlClientProvider>,
  );
  const [, first = "", second = ""] = html.split("<article data-reader-segment=");

  expect(first).toMatch(/^"first"/u);
  expect(first).toContain("<ruby");
  expect(second).toMatch(/^"second"/u);
  expect(second).toContain("<span>再见。</span>");
  expect(second).not.toContain("<ruby");
 });
});
