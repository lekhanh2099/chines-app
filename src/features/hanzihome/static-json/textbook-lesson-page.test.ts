import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { textbookLessonTabs } from "@/lib/textbook-address";

import { getTextbookLesson } from "./business-chinese-static-content";
import { getTextbookLessonOnServer } from "./course-textbooks.server";
import {
 getCourseTextbookCatalog,
 getTextbookCatalog,
 getTextbookCatalogForBookKeys,
} from "./textbook-catalog";
import { resolveTextbookPage, textbookPageParams } from "./textbook-lesson-page";

const openPage = (path?: string[]) => resolveTextbookPage("nhip-cau", path, getTextbookLesson);

describe("the page behind a textbook address", () => {
 it("shows the first lesson at the address of the book", () => {
  for (const path of [undefined, []]) {
   expect(openPage(path)).toEqual({
    books: getTextbookCatalogForBookKeys(["nhip-cau"]),
    lesson: getTextbookLesson("nhip-cau", 1),
    tab: "",
   });
  }
 });

 it("opens a lesson with the tab that the address ends in", () => {
  expect(openPage(["5"])).toMatchObject({ lesson: { number: 5 }, tab: "" });
  for (const tab of textbookLessonTabs) {
   expect(openPage(["5", tab])).toMatchObject({ lesson: { number: 5 }, tab });
  }
 });

 it.each([
  ["0"],
  ["16"],
  ["-1"],
  ["1.5"],
  ["01"],
  ["bad"],
  ["1x"],
  [""],
  ["1", "other"],
  ["1", "vocab", "more"],
 ])("has none for %s %s %s", (...path) => {
  expect(openPage(path)).toBeNull();
 });

 it("exists for every lesson of every book", () => {
  for (const { key, lessons } of [...getTextbookCatalog(), ...getCourseTextbookCatalog()]) {
   const opened = textbookPageParams(key).map(
    ({ lesson }) => resolveTextbookPage(key, lesson, getTextbookLessonOnServer)?.lesson.number,
   );
   expect(opened).toEqual([lessons[0]?.number, ...lessons.map((lesson) => lesson.number)]);
  }
 });
});
