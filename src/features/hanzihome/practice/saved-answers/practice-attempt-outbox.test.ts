import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const device = vi.hoisted(() => ({
 stored: new Map<string, { id: string }>(),
}));

vi.mock("@/features/hanzihome/local/hanzihome-local-db", () => ({
 HANZIHOME_LOCAL_STORES: { pendingMutations: "pendingMutations" },
 putInStore: async (_store: string, value: { id: string }) => {
  device.stored.set(value.id, value);
 },
 deleteFromStore: async (_store: string, id: string) => {
  device.stored.delete(id);
 },
 getAllFromStoreMatching: async (_store: string, schema: z.ZodType) =>
  [...device.stored.values()].flatMap((value) => {
   const parsed = schema.safeParse(value);
   return parsed.success ? [parsed.data] : [];
  }),
}));

import type { z } from "zod";

import { practiceAttemptPayloadSchema } from "@/features/hanzihome/practice/practice-attempt.schemas";
import {
 newQueuedPracticeAttempt,
 queuePracticeAttempt,
 readQueuedPracticeAttempts,
 sendQueuedPracticeAttempts,
} from "./practice-attempt-outbox";

const learner = "98321546-f73c-44d9-8077-25ff5a563c79";
const start = new Date("2026-12-28T04:00:00.000Z");

/** Requests as the server received them; `answer` decides what each one gets back. */
function serverThat(answer: (exerciseId: string) => number) {
 const received: { ownerId: string; attempt: z.output<typeof practiceAttemptPayloadSchema> }[] = [];
 vi.stubGlobal("fetch", async (_url: string, init: { headers: HeadersInit; body: string }) => {
  const attempt = practiceAttemptPayloadSchema.parse(JSON.parse(init.body));
  received.push({ ownerId: new Headers(init.headers).get("X-HanziHome-Owner-Id") ?? "", attempt });
  const status = answer(attempt.direction ?? "");
  if (status === 0) throw new TypeError("Failed to fetch");
  if (status !== 200) return Response.json({ error: "no", code: "NO" }, { status });
  return Response.json({
   attempt: {
    id: attempt.attemptId,
    user_id: learner,
    surface: attempt.surface,
    content_id: attempt.contentId,
    direction: attempt.direction,
    answer: attempt.answer,
    score: attempt.scorePercent === null ? null : attempt.scorePercent / 100,
    response_ms: attempt.responseMs,
    created_at: new Date().toISOString(),
   },
  });
 });
 return received;
}

async function answerExercise(exerciseId: string, ownerId = learner) {
 const attempt = newQueuedPracticeAttempt(ownerId, {
  surface: "exercise",
  contentId: "lesson-1",
  direction: exerciseId,
  answer: { text: "你好" },
  scorePercent: 100,
  responseMs: null,
 });
 await queuePracticeAttempt(attempt);
 vi.advanceTimersByTime(1000);
 return attempt;
}

const waitingIds = async () =>
 (await readQueuedPracticeAttempts(learner)).map(({ payload }) => payload.direction);

describe("practice attempt outbox", () => {
 beforeEach(() => {
  device.stored.clear();
  vi.useFakeTimers({ now: start, toFake: ["Date"] });
  vi.stubGlobal("navigator", { onLine: true });
 });
 afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
 });

 it("sends what waits in the order it was answered, each under one lasting id", async () => {
  const received = serverThat(() => 200);
  const first = await answerExercise("exercise-1");
  const second = await answerExercise("exercise-2");

  const { saved, refusedIds } = await sendQueuedPracticeAttempts(learner);

  expect(received.map(({ attempt }) => attempt.attemptId)).toEqual([first.id, second.id]);
  expect(received.map(({ ownerId }) => ownerId)).toEqual([learner, learner]);
  expect(saved.map(({ id }) => id)).toEqual([first.id, second.id]);
  expect(refusedIds).toEqual([]);
  await expect(waitingIds()).resolves.toEqual([]);
 });

 it("keeps everything from the first failure on, then sends it with the time it waited", async () => {
  await answerExercise("exercise-1");
  await answerExercise("exercise-2");
  await answerExercise("exercise-3");
  serverThat((exerciseId) => (exerciseId === "exercise-2" ? 0 : 200));
  await sendQueuedPracticeAttempts(learner);
  await expect(waitingIds()).resolves.toEqual(["exercise-2", "exercise-3"]);

  serverThat(() => 503);
  await sendQueuedPracticeAttempts(learner);
  await expect(waitingIds()).resolves.toEqual(["exercise-2", "exercise-3"]);

  vi.setSystemTime(new Date("2026-12-28T05:00:00.000Z"));
  const received = serverThat(() => 200);
  await sendQueuedPracticeAttempts(learner);
  expect(received.map(({ attempt }) => attempt.queuedMs)).toEqual([
   60 * 60 * 1000 - 1000,
   60 * 60 * 1000 - 2000,
  ]);
  await expect(waitingIds()).resolves.toEqual([]);
 });

 it("does not report a waiting time for an answer that is sent at once", async () => {
  const received = serverThat(() => 200);
  await answerExercise("exercise-1");
  await sendQueuedPracticeAttempts(learner);
  expect(received[0]?.attempt.queuedMs).toBeUndefined();
 });

 it("drops an attempt that the server refuses for good and goes on with the next", async () => {
  serverThat((exerciseId) => (exerciseId === "exercise-1" ? 400 : 200));
  const refused = await answerExercise("exercise-1");
  const accepted = await answerExercise("exercise-2");

  const { saved, refusedIds } = await sendQueuedPracticeAttempts(learner);

  expect(refusedIds).toEqual([refused.id]);
  expect(saved.map(({ id }) => id)).toEqual([accepted.id]);
  await expect(waitingIds()).resolves.toEqual([]);
 });

 it("leaves the attempts of another account on this device alone", async () => {
  const received = serverThat(() => 200);
  await answerExercise("exercise-1", "ba0bbd1c-1e5e-4b0b-9a39-3f6b3b1c0d11");
  await sendQueuedPracticeAttempts(learner);
  expect(received).toEqual([]);
  expect(device.stored.size).toBe(1);
 });

 it("does not try to send while the browser is offline", async () => {
  const received = serverThat(() => 200);
  await answerExercise("exercise-1");
  vi.stubGlobal("navigator", { onLine: false });
  await sendQueuedPracticeAttempts(learner);
  expect(received).toEqual([]);
  await expect(waitingIds()).resolves.toEqual(["exercise-1"]);
 });
});
