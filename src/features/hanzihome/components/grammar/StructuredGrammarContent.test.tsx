import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { MandarinTtsProvider } from "@/features/speech/MandarinTtsProvider";
import readerDocumentMessages from "../../../../../messages/vi/reader-document.json";
import { describe, expect, it, vi } from "vitest";

import type { GrammarViewModel } from "@/features/hanzihome/types";

vi.mock("server-only", () => ({}));

import { StructuredGrammarContent } from "./StructuredGrammarContent";
import { getStaticStudioLessonDetail } from "@/features/hanzihome/static-json/studio-static-content";

const point: GrammarViewModel = {
 id: "grammar-01",
 cleanTitle: "虽然……但是……",
 core: "Biểu thị quan hệ nhượng bộ.",
 structuresView: [],
 examplesParsed: [
  {
   id: "grammar-01-example-01",
   zh: "虽然下雨，但是我们还是出门了。",
   pinyin: "Suīrán xiàyǔ, dànshì wǒmen háishi chūmén le.",
   vi: "Tuy trời mưa nhưng chúng tôi vẫn ra ngoài.",
  },
 ],
 notes: [],
 detailSections: [],
};

function renderStudyMarkup(element: ReactNode) {
 return renderToStaticMarkup(
  <NextIntlClientProvider
   locale="vi"
   timeZone="Asia/Ho_Chi_Minh"
   messages={{ Reader: { document: readerDocumentMessages } }}
  >
   <MandarinTtsProvider>{element}</MandarinTtsProvider>
  </NextIntlClientProvider>,
 );
}

describe("StructuredGrammarContent", () => {
 it("gives the displayed example inline double-click speech", () => {
  const html = renderStudyMarkup(<StructuredGrammarContent point={point} />);

  expect(html.replace(/<[^>]*>/g, "")).toContain("虽然下雨，但是我们还是出门了。");
  expect(html).toContain('aria-description="Nhấn đúp để đọc từ chữ 虽"');
  expect(html).not.toContain("lucide-volume-2");
  expect(html).toContain("font-hanzi");
 });

 it.each(["source", "verification", "categories"])(
  "keeps examples and pitfalls before collapsed %s details without dropping their content",
  (key) => {
   const html = renderStudyMarkup(
    <StructuredGrammarContent
     point={{
      ...point,
      notes: ["Không bỏ 但是 khi cần nhấn mạnh sự tương phản."],
      detailSections: [
       {
        id: "grammar-01-source",
        key,
        title: "Nguồn",
        lines: ["Tài liệu ngữ pháp HSK."],
       },
      ],
     }}
    />,
   );

   expect(html.indexOf("Ví dụ nhanh")).toBeLessThan(html.indexOf("Lưu ý / bẫy sai"));
   expect(html.indexOf("Lưu ý / bẫy sai")).toBeLessThan(html.indexOf("<details"));
   expect(html.match(/<details\b[^>]*>/)?.[0]).not.toContain("open=");
   expect(html).toContain("Tài liệu ngữ pháp HSK.");
   expect(html.indexOf("Tài liệu ngữ pháp HSK.")).toBeGreaterThan(html.indexOf("<details"));
  },
 );

 it("keeps teaching sections outside the metadata disclosures", () => {
  const html = renderStudyMarkup(
   <StructuredGrammarContent
    point={{
     ...point,
     detailSections: [
      {
       id: "grammar-01-examples",
       key: "examples",
       title: "Ví dụ trong ngữ cảnh",
       lines: ["虽然很累，但是她没有放弃。"],
      },
      {
       id: "grammar-01-verification",
       key: "verification",
       title: "Kiểm chứng",
       lines: ["Đã đối chiếu tài liệu."],
      },
     ],
    }}
   />,
  );

  expect(html).not.toContain("Ví dụ nhanh");
  expect(html.match(/<details\b[^>]*>/)?.[0]).not.toContain("open=");
  expect(html).toContain("虽然很累");
  expect(html).toContain("但是她没有放弃");
  expect(html.indexOf("虽然很累")).toBeLessThan(html.indexOf("<details"));
 });

 it("preserves the displayed teaching and reference content of the real first HSK1 point", () => {
  const hskPoint = getStaticStudioLessonDetail("hanzihome-studio-grammar:lesson:HSK1")?.grammar[0];
  if (!hskPoint) throw new Error("The first HSK1 grammar point must exist.");

  const html = renderStudyMarkup(<StructuredGrammarContent point={hskPoint} />);
  const text = html.replace(/<[^>]*>/g, "");

  expect(text).toContain(hskPoint.core);
  for (const structure of hskPoint.structuresView) {
   expect(text).toContain(structure);
  }
  for (const example of hskPoint.examplesParsed) {
   expect(text).toContain(example.zh);
   expect(text).toContain(example.pinyin);
   expect(text).toContain(example.vi);
  }
  for (const note of hskPoint.notes) {
   expect(text).toContain(note);
  }
  for (const section of hskPoint.detailSections ?? []) {
   expect(text).toContain(section.title);
   for (const line of section.lines) {
    expect(text).toContain(line);
   }
  }
  expect(html.match(/<details\b/g)).toHaveLength(3);
  expect(html.match(/<details\b[^>]*>/g)?.every((tag) => !tag.includes("open="))).toBe(true);
  expect(html.indexOf("Ví dụ nhanh")).toBeLessThan(html.indexOf("<details"));
 });
});
