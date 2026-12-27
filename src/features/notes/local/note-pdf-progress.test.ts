import { beforeEach, describe, expect, it, vi } from "vitest";

import {
 getPdfsInProgress,
 markPdfOpened,
 readLastPdfPage,
 writeLastPdfPage,
} from "./note-pdf-progress";

const pdf = (id: string) => ({ id, page_count: 10 });

describe("note PDF progress", () => {
 beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal("window", {
   localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
   },
  });
 });

 it("lists opened PDFs latest first and leaves out unopened ones", () => {
  writeLastPdfPage("old", 3);
  for (const [id, page] of new Map([
   ["a", 2],
   ["b", 5],
  ])) {
   markPdfOpened(id);
   writeLastPdfPage(id, page);
  }

  const inProgress = getPdfsInProgress([pdf("old"), pdf("never"), pdf("a"), pdf("b")], 3);

  expect(inProgress.map(({ attachment, page }) => [attachment.id, page])).toEqual([
   ["b", 5],
   ["a", 2],
   ["old", 3],
  ]);
  markPdfOpened("a");
  expect(getPdfsInProgress([pdf("a"), pdf("b")], 1)[0]?.attachment.id).toBe("a");
 });

 it("falls back to the first page when the remembered one no longer exists", () => {
  writeLastPdfPage("a", 40);
  expect(readLastPdfPage("a", 10)).toBe(1);
 });
});
