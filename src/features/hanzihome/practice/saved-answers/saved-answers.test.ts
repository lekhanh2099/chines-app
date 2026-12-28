import { describe, expect, it } from "vitest";
import { z } from "zod";

import type {
 LatestPracticeAttempt,
 PracticeAttemptRow,
} from "@/features/hanzihome/practice/practice-attempt.schemas";
import type { QueuedPracticeAttempt } from "./practice-attempt-outbox";
import {
 addStoredAttempts,
 itemOfContent,
 readSavedAnswers,
 savedScorePercent,
 tallySavedAnswers,
 withQueuedAttempts,
 type LatestAttempts,
} from "./saved-answers";

const stored = (overrides: Partial<PracticeAttemptRow>): PracticeAttemptRow => ({
 id: crypto.randomUUID(),
 user_id: "98321546-f73c-44d9-8077-25ff5a563c79",
 surface: "exercise",
 content_id: "lesson-1",
 direction: "exercise-1",
 answer: { text: "你好" },
 score: 1,
 response_ms: null,
 created_at: "2026-12-28T03:00:00.000Z",
 ...overrides,
});

const latestOf = (overrides: Partial<LatestPracticeAttempt> = {}): LatestPracticeAttempt => ({
 id: "af84c8d0-aa7f-4af7-a4b7-71ff6e887a35",
 content_id: "lesson-1",
 direction: "exercise-1",
 answer: { text: "旧" },
 score: 0,
 created_at: "2026-12-27T03:00:00+00:00",
 attempt_count: 2,
 ...overrides,
});

const lesson = (...attempts: LatestPracticeAttempt[]): LatestAttempts => ({
 surface: "exercise",
 contentIds: ["lesson-1"],
 attempts,
});

const waiting = (id: string, direction: string, text: string): QueuedPracticeAttempt => ({
 id,
 type: "practice_attempt.save",
 ownerUserId: "98321546-f73c-44d9-8077-25ff5a563c79",
 createdAt: "2026-12-28T04:00:00.000Z",
 payload: {
  surface: "exercise",
  contentId: "lesson-1",
  direction,
  answer: { text },
  scorePercent: 100,
  responseMs: null,
 },
});

describe("addStoredAttempts", () => {
 it("puts a newer row in place of the one shown and counts it", () => {
  const { attempts } = addStoredAttempts(lesson(latestOf()), [stored({})]);
  expect(attempts).toHaveLength(1);
  expect(attempts[0]).toMatchObject({ answer: { text: "你好" }, score: 1, attempt_count: 3 });
 });

 it("only counts a row that is older than the one shown, such as one from another device", () => {
  const { attempts } = addStoredAttempts(lesson(latestOf()), [
   stored({ created_at: "2026-12-26T03:00:00.000Z" }),
  ]);
  expect(attempts).toEqual([latestOf({ attempt_count: 3 })]);
 });

 it("leaves the scope as it is for rows it has or that belong elsewhere", () => {
  const shown = lesson(latestOf());
  const same = addStoredAttempts(shown, [
   stored({ id: latestOf().id }),
   stored({ content_id: "lesson-2" }),
   stored({ surface: "translation" }),
  ]);
  expect(same).toBe(shown);
 });
});

describe("withQueuedAttempts", () => {
 it("shows what waits on the device as the newest answer without counting it twice", () => {
  const inFlight = waiting(latestOf().id, "exercise-1", "旧");
  const attempts = withQueuedAttempts(lesson(latestOf()), [
   inFlight,
   waiting("0a0bbd1c-1e5e-4b0b-9a39-3f6b3b1c0d11", "exercise-1", "新"),
   waiting("1b0bbd1c-1e5e-4b0b-9a39-3f6b3b1c0d11", "exercise-2", "好"),
  ]);
  expect(attempts).toMatchObject([
   { direction: "exercise-1", answer: { text: "新" }, score: 1, attempt_count: 3 },
   { direction: "exercise-2", answer: { text: "好" }, score: 1, attempt_count: 1 },
  ]);
 });
});

describe("reading and counting saved answers", () => {
 it("reads the answers of a screen and leaves out work that was saved in another shape", () => {
  const answers = readSavedAnswers(
   [latestOf(), latestOf({ direction: "exercise-2", answer: { choice: "A" } })],
   z.object({ text: z.string() }),
   itemOfContent,
  );
  expect([...answers.keys()]).toEqual(["exercise-1"]);
  expect(answers.get("exercise-1")).toEqual({
   answer: { text: "旧" },
   score: 0,
   created_at: latestOf().created_at,
   attempt_count: 2,
  });
 });

 it("counts right and wrong answers of the listed items only; an open question is just done", () => {
  const answers = new Map([
   ["right", { score: 1 }],
   ["wrong", { score: 0 }],
   ["partly", { score: 0.8 }],
   ["open", { score: null }],
   ["elsewhere", { score: 1 }],
  ]);
  expect(tallySavedAnswers(["right", "wrong", "partly", "open", "undone"], answers)).toEqual({
   done: 4,
   correct: 1,
   incorrect: 2,
  });
 });

 it("shows a stored score as the percentage that was saved", () => {
  expect(savedScorePercent({ score: 0.57 })).toBe(57);
  expect(savedScorePercent({ score: 0.29 })).toBe(29);
  expect(savedScorePercent({ score: null })).toBeNull();
 });
});
