import type { ComponentProps, ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { loadAppMessages } from "@/i18n/messages";
import { PreviousResultBadge } from "./PreviousResultBadge";
import { SavedAnswersStrip } from "./SavedAnswersStrip";

const messages = await loadAppMessages("vi");

function textOf(element: ReactNode) {
 return renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   {element}
  </NextIntlClientProvider>,
 ).replace(/<[^>]+>/gu, "|");
}

const strip = (props: Partial<ComponentProps<typeof SavedAnswersStrip>>) =>
 textOf(
  <SavedAnswersStrip
   status="ready"
   tally={{ done: 7, correct: 5, incorrect: 2 }}
   total={11}
   waitingCount={0}
   {...props}
  >
   <span>Làm tiếp</span>
  </SavedAnswersStrip>,
 );

describe("SavedAnswersStrip", () => {
 it("counts the answers and offers what follows from them", () => {
  const text = strip({});
  for (const part of ["Đã làm 7/11 câu", "5 đúng", "2 chưa đúng", "Hiện bài làm cũ", "Làm tiếp"]) {
   expect(text).toContain(part);
  }
  expect(strip({ usesReviewWording: true })).toContain("2 cần xem lại");
 });

 it("leaves out counts of nothing", () => {
  const text = strip({ tally: { done: 0, correct: 0, incorrect: 0 } });
  expect(text).toContain("Đã làm 0/11 câu");
  expect(text).not.toMatch(/0 đúng|0 chưa đúng/u);
 });

 it("tells that the earlier answers are missing instead of showing wrong counts", () => {
  const loading = strip({ status: "loading" });
  const failed = strip({ status: "failed", waitingCount: 2 });
  for (const text of [loading, failed]) {
   expect(text).not.toContain("Đã làm");
   expect(text).not.toContain("Làm tiếp");
  }
  expect(loading).toContain("Đang tải bài làm cũ…");
  expect(failed).toContain("Chưa tải được bài làm cũ, có mạng sẽ tải lại");
  expect(failed).toContain("2 câu chờ gửi, có mạng sẽ tự lưu");
 });

 it("is not there for a guest", () => {
  expect(strip({ status: "hidden" })).toBe("");
 });
});

describe("PreviousResultBadge", () => {
 // Late in the evening in UTC it is the next day for the learner.
 const badge = (props: Omit<ComponentProps<typeof PreviousResultBadge>, "answeredAt">) =>
  textOf(<PreviousResultBadge answeredAt="2026-12-27T18:30:00Z" {...props} />);

 it("names the day in the learner's time zone and the result", () => {
  expect(badge({ score: 1 })).toContain("Lần trước, 28/12: đúng");
  expect(badge({ score: 0 })).toContain("Lần trước, 28/12: chưa đúng");
  expect(badge({ score: 0, usesReviewWording: true })).toContain("Lần trước, 28/12: cần xem lại");
  expect(badge({ score: null })).toContain("Lần trước, 28/12: đã làm");
  expect(badge({ score: 0.88, usesPercent: true })).toContain("Lần trước, 28/12: 88%");
 });
});
