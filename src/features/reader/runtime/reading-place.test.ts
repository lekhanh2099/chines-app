import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildReaderSourceHref } from "@/features/reading/model/reading-source-target";
import { READING_PLACE_SCRIPTS, readingLineOffset, rememberReadingPlace } from "./reading-place";

afterEach(() => vi.unstubAllGlobals());

const passageTops = new Map([
 ["passage-1", 0],
 ["passage-9", 2_000],
 ["passage-20", 4_000],
]);

/** The HTML of a lesson page while the browser reads it. The text scrolls in an area of the page. */
function loadPage({ search = "" } = {}) {
 const stored = new Map<string, string>();
 const localStorage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
 };
 const area = {
  clientHeight: 600,
  scrollHeight: 5_000,
  scrollTop: 0,
  getBoundingClientRect: () => ({ top: 100 }),
 };
 const text = {
  clientHeight: 5_000,
  scrollHeight: 5_000,
  parentElement: area,
  style: "",
  getAttribute: () => "lesson:text",
  setAttribute: (_name: string, value: string) => void (text.style = value),
  removeAttribute: () => void (text.style = ""),
  querySelector: (selector: string) => {
   const id = /^\[data-reader-segment="(.*)"\]$/u.exec(selector)?.[1] ?? "";
   const top = passageTops.get(id);
   if (top === undefined) return null;
   return { getBoundingClientRect: () => ({ top: 100 + top - area.scrollTop }) };
  },
 };
 vi.stubGlobal("window", { localStorage });
 const run = (script: string) =>
  runInNewContext(script, {
   document: { currentScript: { parentElement: text } },
   getComputedStyle: () => ({ overflowY: "auto" }),
   location: { search },
   localStorage,
   CSS: { escape: (value: string) => value },
   URLSearchParams,
  });
 return {
  readStartOfText: () => run(READING_PLACE_SCRIPTS.before),
  readEndOfText: () => run(READING_PLACE_SCRIPTS.behind),
  isTextShown: () => text.style === "",
  scrollTop: () => area.scrollTop,
 };
}

/** Where the area stands when a passage is at the line that decides which one is being read. */
const topOf = (passage: string) => (passageTops.get(passage) ?? 0) - readingLineOffset(600);

describe("opening a text where the learner left it, before the app runs", () => {
 it("shows the text once it stands at the passage", () => {
  const page = loadPage();
  rememberReadingPlace({ documentId: "lesson:text", segmentId: "passage-9" });

  page.readStartOfText();
  expect(page.isTextShown()).toBe(false);
  page.readEndOfText();
  expect(page.isTextShown()).toBe(true);
  expect(page.scrollTop()).toBe(topOf("passage-9"));
 });

 it("leaves another text at its beginning", () => {
  const page = loadPage();
  rememberReadingPlace({ documentId: "lesson:other", segmentId: "passage-9" });

  page.readStartOfText();
  expect(page.isTextShown()).toBe(true);
  page.readEndOfText();
  expect(page.scrollTop()).toBe(0);
 });

 it("goes to the passage that a link names", () => {
  const link = buildReaderSourceHref({
   source: "reader-highlight",
   documentId: "lesson:text",
   paragraphId: "passage-20",
  });
  const page = loadPage({ search: link.slice(link.indexOf("?")) });
  rememberReadingPlace({ documentId: "lesson:text", segmentId: "passage-9" });

  page.readStartOfText();
  page.readEndOfText();
  expect(page.scrollTop()).toBe(topOf("passage-20"));
 });

 it("shows the text whatever becomes of the place meanwhile", () => {
  for (const placeOfAnotherTab of [
   { documentId: "lesson:text", segmentId: "removed" },
   { documentId: "lesson:other", segmentId: "passage-9" },
  ]) {
   const page = loadPage();
   rememberReadingPlace({ documentId: "lesson:text", segmentId: "passage-9" });
   page.readStartOfText();
   rememberReadingPlace(placeOfAnotherTab);
   page.readEndOfText();
   expect(page.isTextShown()).toBe(true);
   expect(page.scrollTop()).toBe(0);
  }
 });
});
