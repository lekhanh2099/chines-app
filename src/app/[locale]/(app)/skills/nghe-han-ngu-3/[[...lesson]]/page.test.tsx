import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace", () => ({
 BusinessChineseStudyWorkspace: () => null,
}));
vi.mock("next-intl/server", () => ({
 getTranslations: vi.fn(async () => (key: string) => key),
 setRequestLocale: vi.fn(),
}));

import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import ListeningQ3Page, { generateMetadata } from "./page";

const openPage = (...lesson: string[]) =>
 ListeningQ3Page({ params: Promise.resolve({ locale: "vi", lesson }) });

describe("ListeningQ3Page", () => {
 it("uses the localized navigation title in metadata", async () => {
  const params = Promise.resolve({ locale: "vi", lesson: ["4"] });
  await expect(generateMetadata({ params })).resolves.toEqual({ title: "listeningQ3" });
 });

 it("opens lesson 1 at the address of the book and each of lessons 1 to 12", async () => {
  const books = getTextbookCatalogForBookKeys(["nghe-han-ngu-3"]);
  const firstPage = await openPage();
  expect(firstPage).toHaveProperty("props.books", books);
  expect(firstPage).toHaveProperty("props.lesson", getTextbookLesson("nghe-han-ngu-3", 1));

  expect(await openPage("12")).toHaveProperty(
   "props.lesson",
   getTextbookLesson("nghe-han-ngu-3", 12),
  );
  await expect(openPage("13")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
 });
});
