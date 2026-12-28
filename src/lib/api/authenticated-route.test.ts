import { beforeEach, describe, expect, it, vi } from "vitest";

const { createBearerSupabaseClient, getBearerUser, getClaims } = vi.hoisted(() => ({
 createBearerSupabaseClient: vi.fn(),
 getBearerUser: vi.fn(),
 getClaims: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({
 createClient: createBearerSupabaseClient,
}));
vi.mock("@/lib/env/public", () => ({
 publicSupabaseEnv: {
  key: "public-anon-key",
  url: "https://project.supabase.co",
 },
}));
vi.mock("@/lib/supabase/server", () => ({
 createClient: vi.fn(async () => ({ auth: { getClaims } })),
}));

import {
 apiError,
 privateNoStoreJson,
 requireAuthenticatedRoute,
 requireSessionOrBearerAuthenticatedRoute,
 verifyExpectedAuthenticatedOwner,
} from "./authenticated-route";

describe("authenticated route contract", () => {
 beforeEach(() => {
  createBearerSupabaseClient.mockReset();
  getBearerUser.mockReset();
  getClaims.mockReset();
 });

 it("returns a stable 401 response when no session exists", async () => {
  getClaims.mockResolvedValue({ data: null, error: null });

  const result = await requireAuthenticatedRoute();

  expect(result.authenticated).toBe(false);
  if (result.authenticated) throw new Error("Expected unauthenticated result");
  expect(result.response.status).toBe(401);
  expect(result.response.headers.get("Cache-Control")).toBe("private, no-store");
  await expect(result.response.json()).resolves.toEqual({
   error: "Unauthorized",
   code: "UNAUTHORIZED",
  });
 });

 it("returns the verified user and session client", async () => {
  getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });

  const result = await requireAuthenticatedRoute();

  expect(result.authenticated).toBe(true);
  if (!result.authenticated) throw new Error("Expected authenticated result");
  expect(result.context.user).toEqual({ id: "user-1" });
 });

 it("binds an expected owner to the verified cookie session, including after an account switch", async () => {
  getClaims.mockResolvedValue({ data: { claims: { sub: "new-owner" } }, error: null });
  const auth = await requireAuthenticatedRoute();
  if (!auth.authenticated) throw new Error("Expected authenticated result");
  const url = "https://app.example/api/hanzihome/lesson-annotations";
  expect(
   verifyExpectedAuthenticatedOwner(
    new Request(url, {
     headers: { "X-HanziHome-Owner-Id": "new-owner" },
    }),
    auth.context,
   ),
  ).toBeNull();
  for (const owner of ["old-owner", ""]) {
   const failure = verifyExpectedAuthenticatedOwner(
    new Request(url, {
     headers: { "X-HanziHome-Owner-Id": owner },
    }),
    auth.context,
   );
   expect(failure?.status).toBe(412);
   expect(failure?.headers.get("Cache-Control")).toBe("private, no-store");
   expect(await failure?.json()).toEqual({
    code: "AUTH_OWNER_MISMATCH",
    error: "Request owner no longer matches the authenticated session",
   });
  }
 });

 it("keeps the cookie session path when no Bearer header is supplied", async () => {
  getClaims.mockResolvedValue({ data: { claims: { sub: "session-user" } }, error: null });

  const result = await requireSessionOrBearerAuthenticatedRoute(
   new Request("https://app.example/api/hanzihome/html-artifacts"),
  );

  expect(result.authenticated).toBe(true);
  if (!result.authenticated) throw new Error("Expected authenticated result");
  expect(result.context.user).toEqual({ id: "session-user" });
  expect(createBearerSupabaseClient).not.toHaveBeenCalled();
 });

 it("verifies a supplied Bearer token before exposing a bearer client", async () => {
  const user = { id: "bearer-user" };
  createBearerSupabaseClient.mockReturnValue({ auth: { getUser: getBearerUser } });
  getBearerUser.mockResolvedValue({ data: { user }, error: null });

  const result = await requireSessionOrBearerAuthenticatedRoute(
   new Request("https://app.example/api/hanzihome/html-artifacts", {
    headers: { Authorization: "Bearer access-token" },
   }),
  );

  expect(result.authenticated).toBe(true);
  if (!result.authenticated) throw new Error("Expected authenticated result");
  expect(result.context.user).toBe(user);
  expect(getClaims).not.toHaveBeenCalled();
  expect(getBearerUser).toHaveBeenCalledWith("access-token");
  expect(createBearerSupabaseClient).toHaveBeenCalledWith(
   "https://project.supabase.co",
   "public-anon-key",
   expect.objectContaining({
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: "Bearer access-token" } },
   }),
  );
 });

 it("rejects malformed or invalid Authorization headers without a cookie fallback", async () => {
  const malformed = await requireSessionOrBearerAuthenticatedRoute(
   new Request("https://app.example/api/hanzihome/html-artifacts", {
    headers: { Authorization: "Basic access-token" },
   }),
  );

  expect(malformed.authenticated).toBe(false);
  if (malformed.authenticated) throw new Error("Expected unauthenticated result");
  expect(malformed.response.status).toBe(401);
  expect(getClaims).not.toHaveBeenCalled();
  expect(createBearerSupabaseClient).not.toHaveBeenCalled();

  const empty = await requireSessionOrBearerAuthenticatedRoute(
   new Request("https://app.example/api/hanzihome/html-artifacts", {
    headers: { Authorization: "" },
   }),
  );

  expect(empty.authenticated).toBe(false);
  if (empty.authenticated) throw new Error("Expected unauthenticated result");
  expect(empty.response.status).toBe(401);
  expect(getClaims).not.toHaveBeenCalled();

  createBearerSupabaseClient.mockReturnValue({ auth: { getUser: getBearerUser } });
  getBearerUser.mockResolvedValue({ data: { user: null }, error: null });

  const invalid = await requireSessionOrBearerAuthenticatedRoute(
   new Request("https://app.example/api/hanzihome/html-artifacts", {
    headers: { Authorization: "Bearer invalid-token" },
   }),
  );

  expect(invalid.authenticated).toBe(false);
  if (invalid.authenticated) throw new Error("Expected unauthenticated result");
  expect(invalid.response.status).toBe(401);
  expect(invalid.response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(getClaims).not.toHaveBeenCalled();
 });

 it("marks private API data as non-cacheable", async () => {
  const response = privateNoStoreJson({ ok: true });

  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  await expect(response.json()).resolves.toEqual({ ok: true });
 });

 it("does not include an error code when none is supplied", async () => {
  const response = apiError("Invalid request", 400);

  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  await expect(response.json()).resolves.toEqual({ error: "Invalid request" });
 });
});
