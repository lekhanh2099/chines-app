import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace", () => ({
 BusinessChineseStudyWorkspace: () => null,
}));

import BusinessChinesePage from "./page";

const openPage = (...lesson: string[]) =>
 BusinessChinesePage({ params: Promise.resolve({ locale: "vi", lesson }) });

describe("BusinessChinesePage", () => {
 it("opens Quyển 3, Bài 1 at the address of the book with Quyển 2 hidden from catalog", async () => {
  const result = await openPage();

  expect(result).toMatchObject({
   props: {
    lesson: {
     id: "business-chinese-tm3-lesson-01",
     number: 1,
     sections: expect.arrayContaining([
      expect.objectContaining({ title: "📌 GIỚI THIỆU TỔNG QUAN" }),
     ]),
    },
    books: [expect.objectContaining({ key: "tm3" })],
   },
  });
  expect(result.props.books).not.toEqual(
   expect.arrayContaining([expect.objectContaining({ key: "tm2" })]),
  );
 });

 it("opens the lesson of Quyển 3 that the address names", async () => {
  expect(await openPage("10")).toMatchObject({
   props: { lesson: { id: "business-chinese-tm3-lesson-10", number: 10 } },
  });
  await expect(openPage("11")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
 });
});
