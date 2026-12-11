import { describe, expect, it } from "vitest";

import {
 formatImportFileSize,
 getHtmlImportTitle,
 isHtmlFileName,
 readHtmlImportFile,
} from "./html-artifact-import";

describe("HTML file import", () => {
 it("accepts only HTML file names", () => {
  expect(isHtmlFileName("on-thi.html")).toBe(true);
  expect(isHtmlFileName("ON-THI.HTM")).toBe(true);
  expect(isHtmlFileName("page.xhtml")).toBe(true);
  expect(isHtmlFileName("anh.png")).toBe(false);
  expect(isHtmlFileName("html")).toBe(false);
 });

 it("names the file from its <title>, else from the file name", () => {
  expect(
   getHtmlImportTitle("<html><head><title> Ôn Thi &amp; HK 7 </title></head></html>", "a.html"),
  ).toBe("Ôn Thi & HK 7");
  expect(getHtmlImportTitle("<main>no title</main>", "doc-hieu-q3.html")).toBe("doc-hieu-q3");
  expect(getHtmlImportTitle("<title>   </title>", "bai-4.htm")).toBe("bai-4");
 });

 it("reads an HTML file and flags files it cannot import", async () => {
  const page = await readHtmlImportFile(
   new File(["<title>Bài 4</title><p>x</p>"], "bai4.html", {
    type: "text/html",
   }),
   "0",
  );
  expect(page).toMatchObject({ title: "Bài 4", problem: null });
  expect(page.html).toContain("<p>x</p>");

  const image = await readHtmlImportFile(new File(["x"], "anh.png"), "1");
  expect(image.problem).toMatch(/Không phải file HTML/);

  const empty = await readHtmlImportFile(new File(["  "], "rong.html"), "2");
  expect(empty.problem).toMatch(/rỗng/);
 });

 it("formats sizes for the file list", () => {
  expect(formatImportFileSize(512)).toBe("512 B");
  expect(formatImportFileSize(412 * 1024)).toBe("412 KB");
  expect(formatImportFileSize(1.5 * 1024 * 1024)).toBe("1.5 MB");
 });
});
