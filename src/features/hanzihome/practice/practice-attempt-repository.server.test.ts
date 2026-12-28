import { beforeEach, describe, expect, it, vi } from "vitest";

const { createServiceRoleSupabaseClient } = vi.hoisted(() => ({
 createServiceRoleSupabaseClient: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service-role.server", () => ({ createServiceRoleSupabaseClient }));
vi.mock("@/features/reading/repositories/reading-content.repository", () => ({
 getReaderAsset: vi.fn(),
 getReaderDocument: vi.fn(),
}));

import {
 listLatestPracticeAttempts,
 PracticeAttemptRefusedError,
 savePracticeAttempt,
} from "@/features/hanzihome/practice/practice-attempt-repository.server";

const userId = "98321546-f73c-44d9-8077-25ff5a563c79";
const attemptId = "af84c8d0-aa7f-4af7-a4b7-71ff6e887a35";
const attemptRow = {
 id: attemptId,
 user_id: userId,
 surface: "review",
 content_id: "vocab:词语",
 direction: null,
 answer: {
  kind: "review",
  itemType: "vocab",
  result: "hard",
 },
 score: null,
 response_ms: null,
 created_at: "2026-08-20T04:00:00.000Z",
};

beforeEach(() => {
 createServiceRoleSupabaseClient.mockReset();
});

describe("savePracticeAttempt", () => {
 it("uses the caller-provided UUID as the durable attempt identity", async () => {
  const single = vi.fn().mockResolvedValue({ data: attemptRow, error: null });
  const select = vi.fn().mockReturnValue({ single });
  const insert = vi.fn().mockReturnValue({ select });
  const from = vi.fn().mockReturnValue({ insert });
  createServiceRoleSupabaseClient.mockReturnValue({ from });

  await expect(
   savePracticeAttempt(
    {
     attemptId,
     surface: "review",
     contentId: "vocab:词语",
     direction: null,
     answer: attemptRow.answer,
     scorePercent: null,
     responseMs: null,
    },
    userId,
   ),
  ).resolves.toEqual(attemptRow);

  expect(insert).toHaveBeenCalledWith({
   id: attemptId,
   user_id: userId,
   surface: "review",
   content_id: "vocab:词语",
   direction: null,
   answer: attemptRow.answer,
   score: null,
   response_ms: null,
  });
 });

 it("gives an attempt that waited on the device the time it was made", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-28T04:00:00.000Z") });
  const single = vi.fn().mockResolvedValue({ data: attemptRow, error: null });
  const insert = vi.fn().mockReturnValue({ select: () => ({ single }) });
  createServiceRoleSupabaseClient.mockReturnValue({ from: () => ({ insert }) });

  try {
   await savePracticeAttempt(
    {
     attemptId,
     surface: "exercise",
     contentId: "lesson-1",
     direction: "exercise-1",
     answer: { text: "你好" },
     scorePercent: 100,
     responseMs: null,
     queuedMs: 90 * 60 * 1000,
    },
    userId,
   );
  } finally {
   vi.useRealTimers();
  }

  expect(insert).toHaveBeenCalledWith(
   expect.objectContaining({ created_at: "2026-12-28T02:30:00.000Z", score: 1 }),
  );
 });

 it("resolves a duplicate UUID retry to the existing owner attempt", async () => {
  const firstSingle = vi.fn().mockResolvedValue({
   data: null,
   error: { code: "23505", message: "duplicate key" },
  });
  const firstSelect = vi.fn().mockReturnValue({ single: firstSingle });
  const insert = vi.fn().mockReturnValue({ select: firstSelect });

  const lookupQuery = {
   eq: vi.fn(),
   maybeSingle: vi.fn().mockResolvedValue({ data: attemptRow, error: null }),
  };
  lookupQuery.eq.mockReturnValue(lookupQuery);
  const lookupSelect = vi.fn().mockReturnValue(lookupQuery);
  const from = vi
   .fn()
   .mockReturnValueOnce({ insert })
   .mockReturnValueOnce({ select: lookupSelect });
  createServiceRoleSupabaseClient.mockReturnValue({ from });

  await expect(
   savePracticeAttempt(
    {
     attemptId,
     surface: "review",
     contentId: "vocab:词语",
     direction: null,
     answer: attemptRow.answer,
     scorePercent: null,
     responseMs: null,
    },
    userId,
   ),
  ).resolves.toEqual(attemptRow);

  expect(lookupQuery.eq).toHaveBeenNthCalledWith(1, "user_id", userId);
  expect(lookupQuery.eq).toHaveBeenNthCalledWith(2, "id", attemptId);
  expect(lookupQuery.maybeSingle).toHaveBeenCalledOnce();
 });

 it("tells an attempt that can never be stored from a database that is out of reach", async () => {
  const save = (code: string) => {
   const single = vi.fn().mockResolvedValue({ data: null, error: { code, message: "refused" } });
   createServiceRoleSupabaseClient.mockReturnValue({
    from: () => ({ insert: () => ({ select: () => ({ single }) }) }),
   });
   return savePracticeAttempt(
    {
     surface: "exercise",
     contentId: "lesson-1",
     direction: "exercise-1",
     answer: { text: "\ud83d" },
     scorePercent: 0,
     responseMs: null,
    },
    userId,
   ).catch((error: Error) => error instanceof PracticeAttemptRefusedError);
  };

  for (const code of ["22003", "22P05", "23514", "PGRST102"]) {
   await expect(save(code)).resolves.toBe(true);
  }
  // No connection, a statement that took too long, a column that a migration has yet to add.
  for (const code of ["", "57014", "PGRST204"]) await expect(save(code)).resolves.toBe(false);
 });
});

describe("listLatestPracticeAttempts", () => {
 const row = (direction: string, createdAt: string, answer: string) => ({
  id: crypto.randomUUID(),
  content_id: "lesson-1",
  direction,
  answer: { text: answer },
  score: 1,
  created_at: createdAt,
 });

 function databaseWith(rows: readonly ReturnType<typeof row>[]) {
  const query = {
   select: vi.fn(),
   eq: vi.fn(),
   in: vi.fn(),
   order: vi.fn(),
   range: vi.fn(async (from: number, to: number) => ({
    data: rows.slice(from, to + 1),
    error: null,
   })),
  };
  for (const step of [query.select, query.eq, query.in, query.order]) step.mockReturnValue(query);
  createServiceRoleSupabaseClient.mockReturnValue({ from: () => query });
  return query;
 }

 it("keeps the newest attempt of every item and counts the ones before it", async () => {
  const query = databaseWith([
   row("exercise-1", "2026-12-28T03:00:00+00:00", "newest"),
   row("exercise-2", "2026-12-28T02:00:00+00:00", "only"),
   row("exercise-1", "2026-12-27T02:00:00+00:00", "older"),
  ]);

  const latest = await listLatestPracticeAttempts(
   { surface: "exercise", contentIds: ["lesson-1", "lesson-2"] },
   userId,
  );

  expect(
   latest.map(({ direction, answer, attempt_count }) => ({ direction, answer, attempt_count })),
  ).toEqual([
   { direction: "exercise-1", answer: { text: "newest" }, attempt_count: 2 },
   { direction: "exercise-2", answer: { text: "only" }, attempt_count: 1 },
  ]);
  expect(query.eq.mock.calls).toEqual([
   ["user_id", userId],
   ["surface", "exercise"],
  ]);
  expect(query.in).toHaveBeenCalledWith("content_id", ["lesson-1", "lesson-2"]);
 });

 it("reads past the row limit of one request, but not without end", async () => {
  const practised = Array.from({ length: 1000 }, () =>
   row("exercise-1", "2026-12-28T03:00:00+00:00", "again"),
  );
  databaseWith([...practised, row("exercise-2", "2026-01-01T00:00:00+00:00", "long ago")]);
  const latest = await listLatestPracticeAttempts(
   { surface: "exercise", contentIds: ["lesson-1"] },
   userId,
  );
  expect(latest.map(({ attempt_count }) => attempt_count)).toEqual([1000, 1]);

  const endless = databaseWith(practised);
  endless.range.mockResolvedValue({ data: practised, error: null });
  await listLatestPracticeAttempts({ surface: "exercise", contentIds: ["lesson-1"] }, userId);
  expect(endless.range).toHaveBeenCalledTimes(10);
 });
});
