import { notifyManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const outbox = vi.hoisted(() => ({
 queuePracticeAttempt: vi.fn(),
 sendPracticeAttempt: vi.fn(),
 sendQueuedPracticeAttempts: vi.fn(),
}));

vi.mock("./practice-attempt-outbox", () => outbox);

import type { PracticeAttemptRow } from "@/features/hanzihome/practice/practice-attempt.schemas";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import type { QueuedPracticeAttempt } from "./practice-attempt-outbox";
import type { LatestAttempts } from "./saved-answers";
import { savePracticeAnswer } from "./saved-answers-cache";

const learner = "98321546-f73c-44d9-8077-25ff5a563c79";
const contentIds = ["lesson-1"];
const attempt: QueuedPracticeAttempt = {
 id: "af84c8d0-aa7f-4af7-a4b7-71ff6e887a35",
 type: "practice_attempt.save",
 ownerUserId: learner,
 createdAt: "2026-12-28T04:00:00.000Z",
 payload: {
  surface: "exercise",
  contentId: "lesson-1",
  direction: "exercise-1",
  answer: { text: "你好" },
  scorePercent: 100,
  responseMs: null,
 },
};
const row: PracticeAttemptRow = {
 id: attempt.id,
 user_id: learner,
 surface: "exercise",
 content_id: "lesson-1",
 direction: "exercise-1",
 answer: { text: "你好" },
 score: 1,
 response_ms: null,
 created_at: "2026-12-28T04:00:00.000Z",
};
const latestKey = hanzihomeQueryKeys.latestPracticeAttempts(learner, "exercise", contentIds);
const queuedKey = hanzihomeQueryKeys.queuedPracticeAttempts(learner);

describe("savePracticeAnswer", () => {
 let queryClient: QueryClient;
 const shownAnswers = () => queryClient.getQueryData<LatestAttempts>(latestKey)?.attempts;

 beforeEach(() => {
  vi.resetAllMocks();
  queryClient = new QueryClient();
  queryClient.setQueryData<LatestAttempts>(latestKey, {
   surface: "exercise",
   contentIds,
   attempts: [],
  });
  queryClient.setQueryData<QueuedPracticeAttempt[]>(queuedKey, [attempt]);
 });

 it("moves an answer from the queue to the stored ones in one step", async () => {
  outbox.sendQueuedPracticeAttempts.mockResolvedValue({ saved: [row], refusedIds: [] });
  const queuedAnswers = () => queryClient.getQueryData<QueuedPracticeAttempt[]>(queuedKey);
  const countsOnScreen: number[] = [];
  // React components hear of changes the same way, through batched calls.
  const showCount = notifyManager.batchCalls(() => {
   countsOnScreen.push((shownAnswers()?.length ?? 0) + (queuedAnswers()?.length ?? 0));
  });
  for (const queryKey of [latestKey, queuedKey]) {
   new QueryObserver(queryClient, { queryKey, enabled: false }).subscribe(showCount);
  }

  await savePracticeAnswer(queryClient, attempt);

  expect(outbox.queuePracticeAttempt).toHaveBeenCalledWith(attempt);
  expect(shownAnswers()).toMatchObject([{ id: attempt.id, attempt_count: 1 }]);
  expect(queuedAnswers()).toEqual([]);
  await vi.waitFor(() => expect(countsOnScreen).not.toEqual([]));
  expect(countsOnScreen.every((count) => count === 1)).toBe(true);
 });

 it("keeps the answer in the queue while the server is out of reach", async () => {
  outbox.sendQueuedPracticeAttempts.mockResolvedValue({ saved: [], refusedIds: [] });
  await savePracticeAnswer(queryClient, attempt);
  expect(shownAnswers()).toEqual([]);
  expect(queryClient.getQueryData(queuedKey)).toEqual([attempt]);
 });

 it("fails when the server refuses the answer, which then no longer waits", async () => {
  outbox.sendQueuedPracticeAttempts.mockResolvedValue({ saved: [], refusedIds: [attempt.id] });
  await expect(savePracticeAnswer(queryClient, attempt)).rejects.toThrow("refused");
  expect(queryClient.getQueryData(queuedKey)).toEqual([]);
 });

 it("sends the answer right away when this browser cannot keep it", async () => {
  outbox.queuePracticeAttempt.mockRejectedValue(new Error("QuotaExceededError"));
  outbox.sendPracticeAttempt.mockResolvedValue(row);
  await savePracticeAnswer(queryClient, attempt);
  expect(outbox.sendQueuedPracticeAttempts).not.toHaveBeenCalled();
  expect(shownAnswers()).toMatchObject([{ id: attempt.id }]);
 });

 it("reads the stored answers again when a read was under way, which may have missed the row", async () => {
  outbox.sendQueuedPracticeAttempts.mockResolvedValue({ saved: [row], refusedIds: [] });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  await savePracticeAnswer(queryClient, attempt);
  const learnersAnswers = {
   queryKey: hanzihomeQueryKeys.latestPracticeAttemptsForUser(learner),
  };
  expect(invalidate).not.toHaveBeenCalledWith(learnersAnswers);

  let finishRead = () => {};
  const read = queryClient.fetchQuery<LatestAttempts>({
   queryKey: latestKey,
   queryFn: () =>
    new Promise((resolve) => {
     finishRead = () => resolve({ surface: "exercise", contentIds, attempts: [] });
    }),
  });
  await savePracticeAnswer(queryClient, attempt);
  expect(invalidate).toHaveBeenCalledWith(learnersAnswers);
  finishRead();
  await read.catch(() => {});
 });
});
