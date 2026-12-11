import { beforeEach, describe, expect, it, vi } from "vitest";

import { emptyLearningState } from "@/features/hanzihome/utils/learning-state";

const supabase = vi.hoisted(() => ({
 getUser: vi.fn(),
 from: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
 createClient: () =>
  Promise.resolve({
   auth: { getUser: supabase.getUser },
   from: supabase.from,
  }),
}));

import { GET, PUT } from "./route";

function learningStateRequest(
 method: "GET" | "PUT",
 options?: { ownerUserId?: string; body?: object },
) {
 return new Request("https://app.example/api/learning-state", {
  method,
  headers: {
   "X-HanziHome-Owner-Id": options?.ownerUserId ?? "user-1",
   ...(options?.body ? { "Content-Type": "application/json" } : {}),
  },
  body: options?.body ? JSON.stringify(options.body) : undefined,
 });
}

function createReadQuery(
 updatedAt: string,
 overrides?: Partial<{
  settings: unknown;
  bookmarks: unknown;
 }>,
) {
 const query = {
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
 };
 query.select.mockReturnValue(query);
 query.eq.mockReturnValue(query);
 query.maybeSingle.mockResolvedValue({
  data: {
   settings: overrides?.settings ?? emptyLearningState.settings,
   bookmarks: overrides?.bookmarks ?? emptyLearningState.bookmarks,
   updated_at: updatedAt,
  },
  error: null,
 });
 return query;
}

describe("/api/learning-state", () => {
 beforeEach(() => {
  vi.clearAllMocks();
  supabase.getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
 });

 it("rejects unauthenticated reads", async () => {
  supabase.getUser.mockResolvedValue({ data: { user: null } });

  const response = await GET(learningStateRequest("GET"));

  expect(response.status).toBe(401);
  expect(supabase.from).not.toHaveBeenCalled();
 });

 it("rejects a request whose expected owner no longer matches the session", async () => {
  const response = await GET(learningStateRequest("GET", { ownerUserId: "user-a" }));

  expect(response.status).toBe(412);
  await expect(response.json()).resolves.toMatchObject({ code: "AUTH_OWNER_MISMATCH" });
  expect(supabase.from).not.toHaveBeenCalled();
 });

 it("rejects writes without an expected remote version", async () => {
  const response = await PUT(
   learningStateRequest("PUT", {
    body: { state: emptyLearningState },
   }),
  );

  expect(response.status).toBe(400);
  expect(supabase.from).not.toHaveBeenCalled();
 });

 it("returns the authoritative state and version", async () => {
  const query = createReadQuery("2026-08-19T00:00:00.000Z");
  supabase.from.mockReturnValue(query);

  const response = await GET(learningStateRequest("GET"));

  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({
   state: emptyLearningState,
   updatedAt: "2026-08-19T00:00:00.000Z",
  });
 });

 it("returns per-book study times and still reads legacy rows without them", async () => {
  const settings = {
   bookResume: { "static:khau-ngu": { lessonId: "khau-ngu-lesson-03", module: "practice" } },
   bookLastStudiedAt: { "static:khau-ngu": "2026-08-18T00:00:00.000Z" },
  };
  supabase.from.mockReturnValue(createReadQuery("2026-08-19T00:00:00.000Z", { settings }));
  const response = await GET(learningStateRequest("GET"));
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toMatchObject({ state: { settings } });

  const legacySettings = { lastLessonId: "lesson-1", lastModule: "vocab" };
  supabase.from.mockReturnValue(
   createReadQuery("2026-08-19T00:00:00.000Z", { settings: legacySettings }),
  );
  const legacy = await GET(learningStateRequest("GET"));
  expect(legacy.status).toBe(200);
  const legacyBody = await legacy.json();
  expect(legacyBody.state.settings).toEqual(legacySettings);
 });

 it("fails closed when the authoritative row is incompatible", async () => {
  const query = createReadQuery("2026-08-19T00:00:00.000Z", {
   bookmarks: { lessons: "not-an-array" },
  });
  supabase.from.mockReturnValue(query);

  const response = await GET(learningStateRequest("GET"));

  expect(response.status).toBe(500);
  await expect(response.json()).resolves.toMatchObject({ code: "LEARNING_STATE_INVALID" });
 });

 it("rejects a stale write with the latest state", async () => {
  const query = createReadQuery("2026-08-19T00:00:01.000Z");
  supabase.from.mockReturnValue(query);

  const response = await PUT(
   learningStateRequest("PUT", {
    body: {
     state: emptyLearningState,
     expectedUpdatedAt: "2026-08-19T00:00:00.000Z",
    },
   }),
  );

  expect(response.status).toBe(409);
  await expect(response.json()).resolves.toMatchObject({
   code: "LEARNING_STATE_CONFLICT",
   state: emptyLearningState,
   updatedAt: "2026-08-19T00:00:01.000Z",
  });
 });
 it("writes only settings and bookmarks, leaving legacy progress columns untouched", async () => {
  const readQuery = createReadQuery("2026-08-19T00:00:00.000Z");
  const writeQuery = {
   update: vi.fn(),
   eq: vi.fn(),
   select: vi.fn(),
   maybeSingle: vi.fn(),
  };
  writeQuery.update.mockReturnValue(writeQuery);
  writeQuery.eq.mockReturnValue(writeQuery);
  writeQuery.select.mockReturnValue(writeQuery);
  writeQuery.maybeSingle.mockResolvedValue({
   data: {
    settings: emptyLearningState.settings,
    bookmarks: emptyLearningState.bookmarks,
    updated_at: "2026-08-19T00:00:02.000Z",
   },
   error: null,
  });
  supabase.from.mockReturnValueOnce(readQuery).mockReturnValueOnce(writeQuery);

  const response = await PUT(
   learningStateRequest("PUT", {
    body: { state: emptyLearningState, expectedUpdatedAt: "2026-08-19T00:00:00.000Z" },
   }),
  );

  expect(response.status).toBe(200);
  const written = writeQuery.update.mock.calls[0]?.[0];
  expect(Object.keys(written).toSorted()).toEqual([
   "bookmarks",
   "settings",
   "updated_at",
   "user_id",
  ]);
 });
});
