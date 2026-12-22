import { describe, expect, it } from "vitest";

import LegacyHanziHomePage from "./page";

describe("links to the former course workspace", () => {
 it.each([
  {
   query: { courseId: "hanyu-q2", bookId: "hanyu-q2-shang", lesson: "3", module: "vocab" },
   target: "/vi/textbooks/hanyu-q2-shang/3?tab=vocab",
  },
  { query: { module: "radicals", q: "水" }, target: "/vi/radicals?q=%E6%B0%B4" },
  {
   query: {
    courseId: "hanzihome-studio-grammar",
    lessonId: "hanzihome-studio-grammar:lesson:HSK2",
    module: "grammar",
   },
   target: "/vi/hsk/grammar?level=HSK2",
  },
  { query: { collection: "doc-hieu" }, target: "/vi/hsk/doc-hieu/1" },
  { query: { collection: "removed" }, target: "/vi/hanzihome" },
 ])("leads $query to $target", async ({ query, target }) => {
  await expect(
   LegacyHanziHomePage({
    params: Promise.resolve({ locale: "vi" }),
    searchParams: Promise.resolve(query),
   }),
  ).rejects.toMatchObject({ digest: expect.stringContaining(`;${target};`) });
 });
});
