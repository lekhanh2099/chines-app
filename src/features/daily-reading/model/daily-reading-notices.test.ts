import { describe, expect, it } from "vitest";

import {
 dailyReadingCaptureRunSchema,
 dailyReadingSchema,
 type DailyReading,
 type DailyReadingCaptureRun,
} from "@/features/daily-reading/model/daily-reading.schemas";
import {
 dailyReadingNoticeKindSchema,
 diffDailyReadingNotices,
} from "@/features/daily-reading/model/daily-reading-notices";

const kind = dailyReadingNoticeKindSchema.enum;
const ARTICLE_ID = "daily:2026-08-19:abc12345";
const RUN_ID = "run-1";

function reading(translation: DailyReading["enrichment"]["translation"]) {
 return dailyReadingSchema.parse({
  schemaVersion: "2.0.0",
  id: ARTICLE_ID,
  publishedDate: "2026-08-19",
  capturedAt: "2026-08-19T10:00:00+07:00",
  releaseKind: "manual",
  provenance: "source-captured",
  source: {
   titleZh: "城市里的公共阅读空间越来越多",
   publisher: "中国新闻网",
   url: "https://www.chinanews.com.cn/example/article.html",
   publishedAt: "2026-08-19T08:00:00+08:00",
   capturedAt: "2026-08-19T10:00:00+07:00",
  },
  article: {
   titleZh: "城市里的公共阅读空间越来越多",
   paragraphs: [
    { id: "source-p1", order: 1, zh: "近年来，越来越多城市开始建设面向公众的阅读空间。" },
    { id: "source-p2", order: 2, zh: "这些空间不仅提供图书，也举办讲座和文化活动。" },
    { id: "source-p3", order: 3, zh: "不少市民把这里当成日常学习和交流的新场所。" },
   ],
   hanCharacterCount: 68,
   fingerprint: "abc12345",
  },
  classification: { topic: "society", targetLevel: "HSK5", estimatedLevel: null },
  estimatedMinutes: 2,
  enrichment: {
   translation,
   vocabulary: { status: "idle" },
   grammar: { status: "idle" },
   questions: { status: "idle" },
  },
 });
}

function captureRun(status: DailyReadingCaptureRun["status"]) {
 return dailyReadingCaptureRunSchema.parse({
  id: RUN_ID,
  date: "2026-08-19",
  kind: "scheduled",
  status,
  stage: status === "succeeded" ? "completed" : "discovering",
  attemptedAt: "2026-08-19T10:00:00+07:00",
  completedAt: status === "pending" ? "" : "2026-08-19T10:01:00+07:00",
  errorCode: status === "failed" ? "NO_ARTICLE" : "",
  errorDetail: "",
  articleId: status === "succeeded" ? ARTICLE_ID : "",
 });
}

const nothing = { items: [], captureRuns: [] };

describe("diffDailyReadingNotices", () => {
 it("reports a capture that starts, then finds an article", () => {
  const started = { items: [], captureRuns: [captureRun("pending")] };
  const found = { items: [reading({ status: "idle" })], captureRuns: [captureRun("succeeded")] };

  expect(diffDailyReadingNotices(nothing, started)).toEqual([
   { kind: kind.capturing, articleId: "", captureRunId: RUN_ID, titleZh: "" },
  ]);
  expect(diffDailyReadingNotices(started, found)).toEqual([
   {
    kind: kind.found,
    articleId: ARTICLE_ID,
    captureRunId: RUN_ID,
    titleZh: "城市里的公共阅读空间越来越多",
   },
  ]);
 });

 it("reports a failed capture once", () => {
  const started = { items: [], captureRuns: [captureRun("pending")] };
  const failed = { items: [], captureRuns: [captureRun("failed")] };

  expect(diffDailyReadingNotices(started, failed).map((notice) => notice.kind)).toEqual([
   kind.captureFailed,
  ]);
  expect(diffDailyReadingNotices(failed, failed)).toEqual([]);
 });

 it("follows a translation from running to failed", () => {
  const idle = { items: [reading({ status: "idle" })], captureRuns: [] };
  const running = {
   items: [reading({ status: "running", startedAt: "2026-08-19T10:02:00+07:00" })],
   captureRuns: [],
  };
  const failed = {
   items: [
    reading({ status: "failed", errorCode: "AI_FAILED", updatedAt: "2026-08-19T10:03:00+07:00" }),
   ],
   captureRuns: [],
  };

  expect(diffDailyReadingNotices(idle, running).map((notice) => notice.kind)).toEqual([
   kind.translating,
  ]);
  expect(diffDailyReadingNotices(running, failed).map((notice) => notice.kind)).toEqual([
   kind.translationFailed,
  ]);
 });
});
