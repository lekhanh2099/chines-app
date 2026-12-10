import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace", () => ({
 BusinessChineseStudyWorkspace: () => null,
}));
vi.mock("next-intl/server", () => ({
 getTranslations: vi.fn(async () => (key: string) => key),
}));

import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import ListeningQ3Page, { generateMetadata } from "./page";

describe("ListeningQ3Page", () => {
 it("uses the localized navigation title in metadata", async () => {
  await expect(generateMetadata()).resolves.toEqual({ title: "listeningQ3" });
 });

 it("renders lesson 1 by default and loads any valid lesson 1..12", async () => {
  const books = getTextbookCatalogForBookKeys(["nghe-han-ngu-3"]);
  const defaultResult = await ListeningQ3Page({
   searchParams: Promise.resolve({}),
  });
  expect(defaultResult).toHaveProperty("props.books", books);
  expect(defaultResult).toHaveProperty("props.lesson", getTextbookLesson("nghe-han-ngu-3", 1));

  const lesson12Result = await ListeningQ3Page({
   searchParams: Promise.resolve({ lesson: "12" }),
  });
  expect(lesson12Result).toHaveProperty("props.lesson", getTextbookLesson("nghe-han-ngu-3", 12));
 });

 it("falls back to lesson 1 when the lesson param is out of range", async () => {
  const result = await ListeningQ3Page({
   searchParams: Promise.resolve({ lesson: "99" }),
  });
  expect(result).toHaveProperty("props.lesson", getTextbookLesson("nghe-han-ngu-3", 1));
 });
});
