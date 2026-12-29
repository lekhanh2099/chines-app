import { beforeEach, describe, expect, it, vi } from "vitest";

import { emptyLearningState } from "@/features/hanzihome/utils/learning-state";

const supabase = vi.hoisted(() => ({
 getClaims: vi.fn(),
 from: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
 createClient: () =>
  Promise.resolve({
   auth: { getClaims: supabase.getClaims },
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

/** Sends `settings` over the `stored` ones and returns the row that was written. */
async function putOverStored(stored: object, settings: object) {
 const updatedAt = "2026-08-19T00:00:00.000Z";
 const writeQuery = { update: vi.fn(), eq: vi.fn(), select: vi.fn(), maybeSingle: vi.fn() };
 writeQuery.update.mockReturnValue(writeQuery);
 writeQuery.eq.mockReturnValue(writeQuery);
 writeQuery.select.mockReturnValue(writeQuery);
 writeQuery.maybeSingle.mockResolvedValue({
  data: { ...emptyLearningState, updated_at: "2026-08-19T00:00:02.000Z" },
  error: null,
 });
 supabase.from
  .mockReturnValueOnce(createReadQuery(updatedAt, { settings: stored }))
  .mockReturnValueOnce(writeQuery);

 const response = await PUT(
  learningStateRequest("PUT", {
   body: { state: { ...emptyLearningState, settings }, expectedUpdatedAt: updatedAt },
  }),
 );
 expect(response.status).toBe(200);
 return writeQuery.update.mock.calls[0]?.[0];
}

describe("/api/learning-state", () => {
 beforeEach(() => {
  vi.clearAllMocks();
  supabase.getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });
 });

 it("rejects unauthenticated reads", async () => {
  supabase.getClaims.mockResolvedValue({ data: null, error: null });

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
  const written = await putOverStored({}, {});

  expect(Object.keys(written).toSorted()).toEqual([
   "bookmarks",
   "settings",
   "updated_at",
   "user_id",
  ]);
 });

 it("keeps the word edits that a page from before them leaves out", async () => {
  const editedAt = "2026-12-28T08:00:00.000Z";
  const wordEdits = { 注册: { pinyin: "zhùcè", editedAt } };
  const meaningEdits = { "row-1": { wordId: "注册", meaning: "ghi danh", editedAt } };
  const readings = ["lao4"];
  const readingEdits = {
   "能落|1": { placeId: "p", clause: "能落", start: 1, text: "落", readings, editedAt },
  };
  const placePinyinEdits = { "row-1": { wordId: "落", pinyin: "lào", readings, editedAt } };
  const word = { hanzi: "押金", pinyin: "yājīn", meaning: "tiền cọc", createdAt: editedAt };
  const stored = {
   wordEdits,
   meaningEdits,
   readingEdits,
   placePinyinEdits,
   customVocab: [{ ...word, id: "saved-1", wordId: "押金", placeId: "row-2" }],
  };

  const fromOldPage = await putOverStored(stored, {
   lastLessonId: "lesson-1",
   customVocab: [
    { ...word, id: "saved-1", note: "mới" },
    { ...word, id: "typed-1", hanzi: "内卷" },
   ],
  });
  expect(JSON.parse(JSON.stringify(fromOldPage.settings))).toEqual({
   lastLessonId: "lesson-1",
   wordEdits,
   meaningEdits,
   readingEdits,
   placePinyinEdits,
   customVocab: [
    { ...word, id: "saved-1", note: "mới", wordId: "押金", placeId: "row-2" },
    { ...word, id: "typed-1", hanzi: "内卷" },
   ],
  });

  const afterUndo = await putOverStored(stored, { wordEdits: {}, meaningEdits: {} });
  expect(afterUndo.settings).toMatchObject({ wordEdits: {}, meaningEdits: {} });
 });
});
