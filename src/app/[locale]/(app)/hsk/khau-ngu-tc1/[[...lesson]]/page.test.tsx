import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace", () => ({
 BusinessChineseStudyWorkspace: () => null,
}));

import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import SpokenChinesePage, { generateStaticParams } from "./page";

const openPage = (...lesson: string[]) =>
 SpokenChinesePage({ params: Promise.resolve({ locale: "vi", lesson }) });

describe("SpokenChinesePage", () => {
 it("opens the first source lesson, Bài 1, at the address of the book", async () => {
  const result = await openPage();
  const books = getTextbookCatalogForBookKeys(["khau-ngu"]);
  expect(result).toHaveProperty("props.lesson", getTextbookLesson("khau-ngu", 1));
  expect(result).toHaveProperty("props.books", books);
  expect(books.map((book) => book.key)).toEqual(["khau-ngu"]);
  expect(books[0]?.lessons.map((lesson) => lesson.number)).toEqual([
   1, 2, 3, 4, 5, 21, 6, 7, 8, 9, 10, 22, 11, 12, 13, 14, 15, 23, 16, 17, 18, 19, 20, 24,
  ]);
  for (const lesson of books[0]?.lessons ?? []) {
   expect(Object.keys(lesson).toSorted()).toEqual([
    "bookKey",
    "id",
    "number",
    "title",
    "vocabCount",
   ]);
  }
 });

 it.each(Array.from({ length: 24 }, (_, index) => index + 1))(
  "builds and opens source lesson or review %i without renumbering the twenty core lessons",
  async (number) => {
   expect(generateStaticParams()).toContainEqual({ lesson: [String(number)] });
   expect(await openPage(String(number))).toHaveProperty(
    "props.lesson",
    getTextbookLesson("khau-ngu", number),
   );
  },
 );

 it("has no page for a lesson that is not in the source", async () => {
  await expect(openPage("25")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
 });
});
