import { describe, expect, it } from "vitest";

import { currentTextbookHref, textbookPath } from "./textbook-address";

describe("textbookPath", () => {
 it.each([
  ["/hsk/han-thuong-mai", "/hsk/han-thuong-mai"],
  ["/hsk/han-thuong-mai/12", "/hsk/han-thuong-mai"],
  ["/hsk/han-thuong-mai/12/vocab", "/hsk/han-thuong-mai"],
  ["/hsk/han-thuong-mai/12%2Fvocab", "/hsk/han-thuong-mai"],
  ["/hsk/han-thuong-mai/12/settings", "/hsk/han-thuong-mai/12/settings"],
  ["/skills/nghe-han-ngu-3/2", "/skills/nghe-han-ngu-3"],
  ["/textbooks/hanyu-q2-shang/3", "/textbooks/hanyu-q2-shang"],
  ["/hsk/grammar", "/hsk/grammar"],
  ["/notes/4", "/notes/4"],
 ])("names the book of %s", (pathname, book) => {
  expect(textbookPath(pathname)).toBe(book);
 });
});

describe("currentTextbookHref", () => {
 it.each([
  ["/hsk/han-thuong-mai?lesson=4", "/hsk/han-thuong-mai/4"],
  ["/hsk/han-thuong-mai?book=tm3&lesson=4&tab=vocab", "/hsk/han-thuong-mai/4?tab=vocab"],
  ["/textbooks/hanyu-q2-shang?tab=text&lesson=03", "/textbooks/hanyu-q2-shang/3?tab=text"],
  ["/hsk/doc-hieu/2?lesson=5", "/hsk/doc-hieu/5"],
 ])("gives %s its lesson page", (href, current) => {
  expect(currentTextbookHref(href)).toBe(current);
 });

 it.each([
  "/hsk/han-thuong-mai",
  "/hsk/han-thuong-mai?tab=vocab",
  "/hsk/han-thuong-mai/4?tab=vocab",
  "/hsk/han-thuong-mai?lesson=next",
  "/hsk/grammar?lesson=4",
  "/speaking-drills?topic=gt-b3-c1&lesson=4",
 ])("leaves %s as it is", (href) => {
  expect(currentTextbookHref(href)).toBe(href);
 });
});
