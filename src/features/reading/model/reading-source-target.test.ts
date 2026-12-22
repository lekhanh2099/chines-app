import { describe, expect, it } from "vitest";

import {
 buildReaderSourceHref,
 parseReaderSourceTarget,
} from "@/features/reading/model/reading-source-target";

describe("reader source targets", () => {
 it.each([
  "/hsk/han-thuong-mai/1",
  "/textbooks/hanyu-q2-shang/9?tab=text",
  "/hsk/doc-hieu?lesson=3&tab=text",
 ])("keeps the address of the lesson for %s", (baseHref) => {
  const target = {
   source: "reader-highlight",
   documentId: "textbook:text",
   paragraphId: "paragraph-2",
   startOffset: 2,
   endOffset: 4,
  } satisfies Parameters<typeof buildReaderSourceHref>[0];
  const href = new URL(buildReaderSourceHref(target, baseHref), "https://app.example");
  const base = new URL(baseHref, "https://app.example");
  expect(href.pathname).toBe(base.pathname);
  for (const [key, value] of base.searchParams) expect(href.searchParams.get(key)).toBe(value);
  expect(parseReaderSourceTarget(href.searchParams)).toEqual(target);
 });
 it("round-trips a document paragraph and selected range", () => {
  const href = buildReaderSourceHref({
   source: "reader-selection",
   documentId: "doc-1",
   paragraphId: "paragraph-2",
   startOffset: 4,
   endOffset: 9,
  });
  const target = parseReaderSourceTarget(new URL(href, "https://app.example").searchParams);

  expect(target).toEqual({
   source: "reader-selection",
   documentId: "doc-1",
   paragraphId: "paragraph-2",
   startOffset: 4,
   endOffset: 9,
  });
 });

 it("round-trips paragraph-only shadowing context", () => {
  const href = buildReaderSourceHref({
   source: "shadowing",
   documentId: "doc-2",
   paragraphId: "paragraph-3",
  });

  expect(parseReaderSourceTarget(new URL(href, "https://app.example").searchParams)).toEqual({
   source: "shadowing",
   documentId: "doc-2",
   paragraphId: "paragraph-3",
  });
 });

 it("rejects incomplete and reversed ranges", () => {
  expect(
   parseReaderSourceTarget(
    new URLSearchParams({
     source: "reader-selection",
     document: "doc-1",
     paragraph: "p-1",
     start: "5",
    }),
   ),
  ).toBeNull();
  expect(
   parseReaderSourceTarget(
    new URLSearchParams({
     source: "reader-selection",
     document: "doc-1",
     paragraph: "p-1",
     start: "5",
     end: "4",
    }),
   ),
  ).toBeNull();
 });
});
