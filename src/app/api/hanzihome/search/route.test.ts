import { createClient } from "@supabase/supabase-js";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { HanziHomeSearchResponseSchema } from "@/features/hanzihome/search/types";
import {
 apiError,
 type AuthenticatedRouteContext,
 type requireAuthenticatedRoute,
} from "@/lib/api/authenticated-route";
import type { getUserNotesForSearch } from "@/services/notes/notes.service";
import type { Database } from "@/types/supabase.generated";

const boundary = vi.hoisted(() => ({
 getNotes: vi.fn<typeof getUserNotesForSearch>(),
 authenticate: vi.fn<typeof requireAuthenticatedRoute>(),
}));
// Each test re-imports the route, which rebuilds the static corpus index (~3 s).
vi.setConfig({ testTimeout: 30_000 });
vi.mock("server-only", () => ({}));
vi.mock("@/services/notes/notes.service", () => ({ getUserNotesForSearch: boundary.getNotes }));
vi.mock("@/lib/api/authenticated-route", async (importOriginal) => ({
 ...(await importOriginal<typeof import("@/lib/api/authenticated-route")>()),
 requireAuthenticatedRoute: boundary.authenticate,
}));

const contextA: AuthenticatedRouteContext = {
 supabase: createClient<Database>("https://example.supabase.co", "fixture-key", {
  auth: { persistSession: false, autoRefreshToken: false },
 }),
 user: { id: "00000000-0000-4000-8000-000000000001" },
};
const contextB: AuthenticatedRouteContext = {
 ...contextA,
 user: { id: "00000000-0000-4000-8000-000000000002" },
};
const noteA = {
 id: "note-a",
 title: "Nhật ký Tết",
 tags: [],
 updated_at: "2026-11-01T00:00:00Z",
 content: {
  root: { children: [{ type: "paragraph", children: [{ type: "text", text: "一家人团聚" }] }] },
 },
};

function request(query: string) {
 return new Request(`http://localhost/api/hanzihome/search?${query}`);
}

async function ids(response: Response) {
 const payload = HanziHomeSearchResponseSchema.parse(await response.json());
 return payload.results.map((result) => result.item.id);
}

describe("GET /api/hanzihome/search", () => {
 // The first import transforms the static corpus JSON; later imports reuse the transform.
 beforeAll(async () => {
  await import("./route");
 }, 60_000);
 beforeEach(() => {
  vi.resetModules();
  boundary.getNotes.mockReset();
  boundary.authenticate.mockReset();
  boundary.getNotes.mockResolvedValue([]);
 });

 it("rejects a guest before reading any content", async () => {
  const { GET } = await import("./route");
  boundary.authenticate.mockResolvedValue({
   authenticated: false,
   response: apiError("Unauthorized", 401, "UNAUTHORIZED"),
  });
  expect((await GET(request("q=%E5%9B%A2%E8%81%9A"))).status).toBe(401);
  expect(boundary.getNotes).not.toHaveBeenCalled();
 });

 it.each(["", "q=%20", "q=a&category=unknown", "q=a&limit=0", "q=a&limit=61", "q=a&limit=x"])(
  "rejects invalid parameters %s",
  async (query) => {
   const { GET } = await import("./route");
   boundary.authenticate.mockResolvedValue({ authenticated: true, context: contextA });
   const response = await GET(request(query));
   expect(response.status).toBe(400);
   await expect(response.json()).resolves.toEqual({
    error: "Invalid search request",
    code: "INVALID_SEARCH_REQUEST",
   });
   expect(boundary.getNotes).not.toHaveBeenCalled();
  },
 );

 it("returns ranked textbook and note results with category counts", async () => {
  const { GET } = await import("./route");
  boundary.authenticate.mockResolvedValue({ authenticated: true, context: contextA });
  boundary.getNotes.mockResolvedValue([noteA]);
  const response = await GET(request("q=%E5%9B%A2%E8%81%9A&limit=60"));
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  const payload = HanziHomeSearchResponseSchema.parse(await response.json());
  const resultIds = payload.results.map((result) => result.item.id);
  expect(payload.query).toBe("团聚");
  expect(payload.category).toBe("all");
  expect(payload.results.length).toBeLessThanOrEqual(60);
  expect(resultIds).toContain("note:note-a");
  expect(resultIds.some((id) => id.startsWith("textbook-"))).toBe(true);
  expect(payload.counts.all).toBeGreaterThanOrEqual(payload.results.length);
  expect(payload.counts.note).toBe(1);
  expect(boundary.getNotes).toHaveBeenCalledWith(contextA.supabase, contextA.user.id, 300);

  const notesOnly = HanziHomeSearchResponseSchema.parse(
   await (await GET(request("q=%E5%9B%A2%E8%81%9A&category=note"))).json(),
  );
  expect(notesOnly.results.map((result) => result.item.id)).toEqual(["note:note-a"]);
  expect(notesOnly.counts).toEqual(payload.counts);
 });

 it("finds a converted course lesson and opens it in the textbook reader", async () => {
  const { GET } = await import("./route");
  boundary.authenticate.mockResolvedValue({ authenticated: true, context: contextA });
  // 父亲的谜语 is lesson 1 of the converted Boya book.
  const payload = HanziHomeSearchResponseSchema.parse(
   await (await GET(request("q=%E7%88%B6%E4%BA%B2%E7%9A%84%E8%B0%9C%E8%AF%AD&limit=60"))).json(),
  );
  const lesson = payload.results.find(
   (result) => result.item.id === "textbook-lesson:boya-9e-advanced-1-lesson-01",
  );
  expect(lesson?.item.href).toBe("/textbooks/boya-9e-advanced-1/1");
 });

 it("reads each owner's notes live and never serves them to another owner", async () => {
  const { GET } = await import("./route");
  const query = "q=%E5%9B%A2%E8%81%9A&category=note";
  boundary.authenticate.mockResolvedValue({ authenticated: true, context: contextA });
  boundary.getNotes.mockResolvedValueOnce([noteA]);
  expect(await ids(await GET(request(query)))).toEqual(["note:note-a"]);

  boundary.authenticate.mockResolvedValue({ authenticated: true, context: contextB });
  expect(await ids(await GET(request(query)))).toEqual([]);
  expect(boundary.getNotes).toHaveBeenLastCalledWith(contextB.supabase, contextB.user.id, 300);
  expect(boundary.getNotes).toHaveBeenCalledTimes(2);
 });

 it("finds a radical by its written form and by its name", async () => {
  const { GET } = await import("./route");
  boundary.authenticate.mockResolvedValue({ authenticated: true, context: contextA });
  // 亻 is a variant of 人, "bộ Nhân".
  for (const query of ["%E4%BA%BB", "b%E1%BB%99%20nh%C3%A2n"]) {
   expect(await ids(await GET(request(`q=${query}&category=radical`)))).toContain(
    "radical:radical-001",
   );
  }
 });

 it("returns a redacted 503 when the notes cannot be read", async () => {
  const { GET } = await import("./route");
  boundary.authenticate.mockResolvedValue({ authenticated: true, context: contextA });
  boundary.getNotes.mockRejectedValueOnce(new Error("private notes failure"));
  const response = await GET(request("q=a"));
  expect(response.status).toBe(503);
  await expect(response.json()).resolves.toEqual({
   error: "Could not search HanziHome",
   code: "SEARCH_UNAVAILABLE",
  });
 });
});
