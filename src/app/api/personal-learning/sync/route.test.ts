import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getClaims: vi.fn(), from: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
 createClient: () => Promise.resolve({ auth: { getClaims: mocks.getClaims } }),
}));
vi.mock("@/lib/supabase/service-role.server", () => ({
 createServiceRoleSupabaseClient: () => ({ from: mocks.from }),
}));

import {
 LISTENING_PLAYLISTS_NODE_ID,
 SHADOWING_PRACTICE_NODE_ID,
 VOCAB_WEAKNESS_NODE_ID,
} from "@/features/personal-learning/sync/learning-sync.schemas";

import { GET, PUT } from "./route";

const ownerId = "00000000-0000-4000-8000-000000000001";
const videoNodeId = "sync:shadowing-video:aaaaaaaaaaa";

/** A PostgREST query that records its filters and resolves to `result` wherever it ends. */
function query(result: object) {
 const builder = {
  select: vi.fn(),
  eq: vi.fn(),
  like: vi.fn(),
  order: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(() => Promise.resolve(result)),
  limit: vi.fn(() => Promise.resolve(result)),
  maybeSingle: vi.fn(() => Promise.resolve(result)),
 };
 for (const step of [builder.select, builder.eq, builder.like, builder.order, builder.update]) {
  step.mockReturnValue(builder);
 }
 mocks.from.mockReturnValue(builder);
 return builder;
}

function syncRequest(search = "", body?: object, owner = ownerId) {
 return new Request(`https://app.example/api/personal-learning/sync${search}`, {
  method: body ? "PUT" : "GET",
  headers: { "X-HanziHome-Owner-Id": owner },
  body: body && JSON.stringify(body),
 });
}

describe("/api/personal-learning/sync", () => {
 beforeEach(() => {
  vi.clearAllMocks();
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: ownerId } }, error: null });
 });

 it("refuses visitors and requests made for another account", async () => {
  expect((await GET(syncRequest("", undefined, "someone-else"))).status).toBe(412);
  expect(
   (await PUT(syncRequest("", { nodeId: videoNodeId, expectedRevision: 0, state: {} }, "x")))
    .status,
  ).toBe(412);
  mocks.getClaims.mockResolvedValue({ data: null, error: null });
  expect((await GET(syncRequest())).status).toBe(401);
  expect(mocks.from).not.toHaveBeenCalled();
 });

 it("lists only the caller's own synced rows, without their content", async () => {
  const rows = query({ data: [{ node_id: videoNodeId, revision: 3 }], error: null });

  const response = await GET(syncRequest());

  await expect(response.json()).resolves.toEqual({
   documents: [{ nodeId: videoNodeId, revision: 3 }],
  });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(rows.select).toHaveBeenCalledWith("node_id, revision");
  expect(rows.eq).toHaveBeenCalledWith("user_id", ownerId);
  expect(rows.like).toHaveBeenCalledWith("node_id", "sync:%");
 });

 it("returns one document of the caller, and 404 when there is none", async () => {
  const found = query({ data: { revision: 3, state: { words: {} } }, error: null });
  const response = await GET(syncRequest(`?nodeId=${encodeURIComponent(videoNodeId)}`));
  await expect(response.json()).resolves.toEqual({ revision: 3, state: { words: {} } });
  expect(found.eq.mock.calls).toEqual([
   ["user_id", ownerId],
   ["node_id", videoNodeId],
  ]);

  query({ data: null, error: null });
  expect((await GET(syncRequest(`?nodeId=${encodeURIComponent(videoNodeId)}`))).status).toBe(404);
 });

 it.each([
  VOCAB_WEAKNESS_NODE_ID,
  LISTENING_PLAYLISTS_NODE_ID,
  SHADOWING_PRACTICE_NODE_ID,
  videoNodeId,
 ])("reads and writes the row %s", async (nodeId) => {
  query({ data: { revision: 1, state: {} }, error: null });
  const search = `?nodeId=${encodeURIComponent(nodeId)}`;
  expect((await GET(syncRequest(search))).status).toBe(200);
  const write = { nodeId, expectedRevision: 0, state: {} };
  expect((await PUT(syncRequest("", write))).status).toBe(200);
 });

 it.each(["", "ba-bei", "sync:%", "sync:shadowing-video:short", "sync:vocab-weakness:other"])(
  "does not read or write the row id %j",
  async (nodeId) => {
   const search = `?nodeId=${encodeURIComponent(nodeId)}`;
   expect((await GET(syncRequest(search))).status).toBe(400);
   expect((await PUT(syncRequest("", { nodeId, expectedRevision: 0, state: {} }))).status).toBe(
    400,
   );
   expect(mocks.from).not.toHaveBeenCalled();
  },
 );

 it("creates a row at revision 1, and reports a conflict when it exists already", async () => {
  const state = { words: { 存款: { score: 2 } } };
  const write = { nodeId: "sync:vocab-weakness", expectedRevision: 0, state };
  const created = query({ error: null });
  const response = await PUT(syncRequest("", write));
  await expect(response.json()).resolves.toEqual({ revision: 1 });
  expect(created.insert).toHaveBeenCalledWith({
   user_id: ownerId,
   node_id: "sync:vocab-weakness",
   state,
   revision: 1,
  });
  expect(created.update).not.toHaveBeenCalled();

  query({ error: { code: "23505", message: "duplicate key" } });
  const conflict = await PUT(syncRequest("", write));
  expect(conflict.status).toBe(409);
  await expect(conflict.json()).resolves.toMatchObject({ code: "LEARNING_SYNC_CONFLICT" });
 });

 it("replaces only the revision the device has seen", async () => {
  const write = { nodeId: videoNodeId, expectedRevision: 4, state: { title: "你好" } };
  const updated = query({ data: { revision: 5 }, error: null });
  await expect((await PUT(syncRequest("", write))).json()).resolves.toEqual({ revision: 5 });
  expect(updated.update).toHaveBeenCalledWith({ state: write.state, revision: 5 });
  expect(updated.eq.mock.calls).toEqual([
   ["user_id", ownerId],
   ["node_id", videoNodeId],
   ["revision", 4],
  ]);

  query({ data: null, error: null });
  expect((await PUT(syncRequest("", write))).status).toBe(409);
 });

 it("answers 503, not a conflict, when the database fails", async () => {
  const failure = { data: null, error: { code: "57014", message: "timeout" } };
  query(failure);
  expect((await GET(syncRequest())).status).toBe(503);
  for (const expectedRevision of [0, 2]) {
   query(failure);
   const response = await PUT(
    syncRequest("", { nodeId: videoNodeId, expectedRevision, state: {} }),
   );
   expect(response.status).toBe(503);
   await expect(response.json()).resolves.toEqual({
    error: "Could not save synced learning data",
    code: "LEARNING_SYNC_UNAVAILABLE",
   });
  }
 });

 it("rejects a payload without a revision or with more than the contract", async () => {
  query({ error: null });
  for (const body of [
   { nodeId: videoNodeId, state: {} },
   { nodeId: videoNodeId, expectedRevision: -1, state: {} },
   { nodeId: videoNodeId, expectedRevision: 0, state: [] },
   { nodeId: videoNodeId, expectedRevision: 0, state: {}, user_id: "someone-else" },
  ]) {
   expect((await PUT(syncRequest("", body))).status).toBe(400);
  }
  expect(mocks.from).not.toHaveBeenCalled();
 });
});
