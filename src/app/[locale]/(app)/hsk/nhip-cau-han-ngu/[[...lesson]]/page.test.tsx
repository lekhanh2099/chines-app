import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace", () => ({
 BusinessChineseStudyWorkspace: () => null,
}));

import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import ChineseBridgePage, { metadata } from "./page";

const openPage = (...lesson: string[]) =>
 ChineseBridgePage({ params: Promise.resolve({ locale: "vi", lesson }) });

describe("ChineseBridgePage", () => {
 it("uses the textbook name for the browser tab title", () => {
  expect(metadata.title).toBe(getTextbookCatalogForBookKeys(["nhip-cau"])[0]?.label);
 });

 it("opens Nhịp cầu Hán ngữ, Bài 1 at the address of the book", async () => {
  const result = await openPage();
  const lesson = getTextbookLesson("nhip-cau", 1);

  expect(lesson?.sections.length).toBeGreaterThan(0);
  expect(result).toHaveProperty("props.lesson", lesson);
  expect(result).toMatchObject({
   key: lesson?.id,
   props: { lesson: { bookKey: "nhip-cau", number: 1 } },
  });
 });

 it("opens the lesson that the address names, up to the final one", async () => {
  const lesson = getTextbookLesson("nhip-cau", 15);

  expect(lesson?.sections.length).toBeGreaterThan(0);
  expect(await openPage("15")).toHaveProperty("props.lesson", lesson);
  await expect(openPage("16")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
 });

 it("passes the scoped textbook book as summary without unrelated lesson detail", async () => {
  const result = await openPage("2");
  const catalog = getTextbookCatalogForBookKeys(["nhip-cau"]);

  expect(result).toHaveProperty("props.books", catalog);
  expect(catalog.map((book) => book.key)).toEqual(["nhip-cau"]);
  expect(catalog.map((book) => book.lessons.length)).toEqual([15]);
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
