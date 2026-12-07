import { z } from "zod";

import type { DailyReading, DailyReadingCaptureRun } from "./daily-reading.schemas";

export const dailyReadingNoticeKindSchema = z.enum([
 "capturing",
 "captureFailed",
 "found",
 "translating",
 "translated",
 "translationFailed",
]);

/** One change in background reading work that the learner should hear about. */
export type DailyReadingNotice = {
 kind: z.infer<typeof dailyReadingNoticeKindSchema>;
 /** Empty while a capture has not produced an article. */
 articleId: string;
 /** Capture run behind the notice; empty for translation notices. */
 captureRunId: string;
 titleZh: string;
};

type DailyReadingWork = {
 items: readonly DailyReading[];
 captureRuns: readonly DailyReadingCaptureRun[];
};

const kind = dailyReadingNoticeKindSchema.enum;

/**
 * Compares two states of the reading ledger and lists what changed for the learner:
 * a capture started, failed or found an article, and a translation started, finished or failed.
 */
export function diffDailyReadingNotices(
 previous: DailyReadingWork,
 next: DailyReadingWork,
): DailyReadingNotice[] {
 const notices: DailyReadingNotice[] = [];

 for (const run of next.captureRuns) {
  const before = previous.captureRuns.find((item) => item.id === run.id);
  if (before?.status === run.status) continue;
  const article = next.items.find((item) => item.id === run.articleId);
  const notice = { articleId: "", captureRunId: run.id, titleZh: "" };
  if (run.status === "pending") notices.push({ ...notice, kind: kind.capturing });
  if (run.status === "failed") notices.push({ ...notice, kind: kind.captureFailed });
  if (run.status === "succeeded" && article) {
   notices.push({
    kind: kind.found,
    articleId: article.id,
    captureRunId: run.id,
    titleZh: article.article.titleZh,
   });
  }
 }

 for (const reading of next.items) {
  const before = previous.items.find((item) => item.id === reading.id);
  const status = reading.enrichment.translation.status;
  // An article that was not there before is announced by its capture run.
  if (!before || before.enrichment.translation.status === status) continue;
  const notice = { articleId: reading.id, captureRunId: "", titleZh: reading.article.titleZh };
  if (status === "running") notices.push({ ...notice, kind: kind.translating });
  if (status === "ready") notices.push({ ...notice, kind: kind.translated });
  if (status === "failed") notices.push({ ...notice, kind: kind.translationFailed });
 }

 return notices;
}
