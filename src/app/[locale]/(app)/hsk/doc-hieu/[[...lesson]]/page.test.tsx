import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace", () => ({
 BusinessChineseStudyWorkspace: () => null,
}));

import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import ReadingComprehensionPage, { generateStaticParams } from "./page";

const openPage = (...lesson: string[]) =>
 ReadingComprehensionPage({ params: Promise.resolve({ locale: "vi", lesson }) });

describe("ReadingComprehensionPage", () => {
 it("opens Đọc hiểu, Bài 1 at the address of the book", async () => {
  const result = await openPage();
  const lesson = getTextbookLesson("doc-hieu", 1);

  expect(lesson?.sections.length).toBeGreaterThan(0);
  expect(result).toHaveProperty("props.lesson", lesson);
  expect(result).toMatchObject({
   key: lesson?.id,
   props: { lesson: { bookKey: "doc-hieu", number: 1 } },
  });
 });

 it("builds a page for the book and for each of its 18 lessons", async () => {
  expect(generateStaticParams()).toEqual([
   { lesson: [] },
   ...Array.from({ length: 18 }, (_, index) => ({ lesson: [String(index + 1)] })),
  ]);
  const lesson = getTextbookLesson("doc-hieu", 18);

  expect(lesson?.sections.length).toBeGreaterThan(0);
  expect(await openPage("18")).toHaveProperty("props.lesson", lesson);
 });

 it("has no page for a lesson that is not in the book", async () => {
  await expect(openPage("19")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
 });

 it("passes the scoped textbook book as summary without unrelated lesson detail", async () => {
  const result = await openPage("2");
  const catalog = getTextbookCatalogForBookKeys(["doc-hieu"]);

  expect(result).toHaveProperty("props.books", catalog);
  expect(catalog.map((book) => book.key)).toEqual(["doc-hieu"]);
  expect(catalog.map((book) => book.lessons.length)).toEqual([18]);
  for (const book of catalog) {
   expect(Object.keys(book).toSorted()).toEqual(["id", "key", "label", "lessons"]);
   for (const lesson of book.lessons) {
    expect(Object.keys(lesson).toSorted()).toEqual([
     "bookKey",
     "id",
     "number",
     "title",
     "vocabCount",
    ]);
   }
  }
 });
});
