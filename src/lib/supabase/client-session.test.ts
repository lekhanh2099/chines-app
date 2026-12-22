import { createBrowserClient, stringToBase64URL } from "@supabase/ssr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchAsLearner, getClientSessionUser } from "./client-session";

const url = "https://project.supabase.co";

vi.mock("@/lib/env/public", () => ({
 publicSupabaseEnv: { url: "https://project.supabase.co", key: "publishable" },
}));

const learner = {
 id: "learner",
 aud: "authenticated",
 created_at: "2026-01-01T00:00:00Z",
 email: "learner@example.test",
 app_metadata: { provider: "email" },
 user_metadata: { full_name: "Learner" },
};
const expiredSession = {
 access_token: "old",
 refresh_token: "old",
 token_type: "bearer",
 expires_in: 3_600,
 expires_at: 1,
 user: learner,
};
const expired = `base64-${stringToBase64URL(JSON.stringify(expiredSession))}`;
const renewSession = (user = learner) =>
 Response.json({
  ...expiredSession,
  access_token: "new",
  expires_at: Date.now() / 1000 + 3_600,
  user,
 });

const cookies = new Map<string, string>();

/** The installed Supabase client on this browser, with the given answers from its server. */
function openClient(fetch: typeof globalThis.fetch) {
 return createBrowserClient(url, "publishable", {
  isSingleton: false,
  global: { fetch },
  cookies: {
   getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
   setAll: (changes) => {
    for (const { name, value } of changes) {
     if (value) cookies.set(name, value);
     else cookies.delete(name);
    }
   },
  },
 });
}

beforeEach(() => {
 vi.useFakeTimers();
 vi.stubGlobal("navigator", { onLine: true });
 vi.stubGlobal("document", {
  get cookie() {
   return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  },
 });
 cookies.clear();
 cookies.set("NEXT_LOCALE", "vi");
});

afterEach(() => {
 vi.useRealTimers();
 vi.unstubAllGlobals();
 vi.restoreAllMocks();
});

describe("getClientSessionUser", () => {
 const unreachable = vi.fn(async () => {
  throw new TypeError("Failed to fetch");
 });

 beforeEach(() => {
  unreachable.mockClear();
  // Supabase reports each failed renewal there.
  vi.spyOn(console, "warn").mockReturnValue();
 });

 it("returns null when the browser has no session", async () => {
  await expect(getClientSessionUser(openClient(unreachable))).resolves.toBeNull();
  expect(unreachable).not.toHaveBeenCalled();
 });

 it("fails closed when the session cannot be read", async () => {
  const getSession = vi.fn(async () => {
   throw new Error("Lock broken");
  });
  await expect(getClientSessionUser({ auth: { getSession } })).resolves.toBeNull();
  expect(getSession).toHaveBeenCalledOnce();
 });

 it("renews an expired session", async () => {
  cookies.set("sb-project-auth-token", expired);
  const renewed = { ...learner, email: "renewed@example.test" };
  const supabase = openClient(async () => renewSession(renewed));
  await expect(getClientSessionUser(supabase)).resolves.toEqual(renewed);
 });

 it("signs out when the server refuses to renew the session", async () => {
  cookies.set("sb-project-auth-token", expired);
  const supabase = openClient(async () =>
   Response.json({ error_code: "refresh_token_not_found", msg: "Gone" }, { status: 400 }),
  );
  await expect(getClientSessionUser(supabase)).resolves.toBeNull();
 });

 it("keeps the learner while the session cannot be renewed", async () => {
  cookies.set("sb-project-auth-token", expired);
  const supabase = openClient(unreachable);
  const opened = getClientSessionUser(supabase);
  await vi.advanceTimersByTimeAsync(3_000);
  await expect(opened).resolves.toEqual(learner);

  // Supabase then gives up and reports no session, although nobody signed out.
  await vi.advanceTimersByTimeAsync(30_000);
  const { data } = await supabase.auth.getSession();
  expect(data.session).toBeNull();
  await expect(getClientSessionUser(supabase)).resolves.toEqual(learner);
 });

 describe("without a network", () => {
  beforeEach(() => vi.stubGlobal("navigator", { onLine: false }));

  it("keeps the learner of an expired session without asking the server", async () => {
   cookies.set("sb-project-auth-token", expired);
   await expect(getClientSessionUser(openClient(unreachable))).resolves.toEqual(learner);
   expect(unreachable).not.toHaveBeenCalled();
  });

  it("reads a session that is split over several cookies", async () => {
   cookies.set("sb-project-auth-token.0", expired.slice(0, 100));
   cookies.set("sb-project-auth-token.1", expired.slice(100));
   await expect(getClientSessionUser(openClient(unreachable))).resolves.toEqual(learner);
  });

  it.each([
   { name: "after signing out", cookie: "", value: "" },
   { name: "for another project", cookie: "sb-other-auth-token", value: expired },
   { name: "for an unreadable session", cookie: "sb-project-auth-token", value: "base64-e30" },
  ])("has no learner $name", async ({ cookie, value }) => {
   if (cookie) cookies.set(cookie, value);
   await expect(getClientSessionUser(openClient(unreachable))).resolves.toBeNull();
  });
 });
});

describe("fetchAsLearner", () => {
 /** Reads notes on this browser: what the page gets, and who asked for them. */
 async function readNotes(renew: () => Response) {
  const askedBy = new Array<string | null>();
  vi.spyOn(console, "warn").mockReturnValue();
  vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
   if (input.startsWith(`${url}/auth/`)) return renew();
   askedBy.push(new Headers(init.headers).get("Authorization"));
   return Response.json([]);
  });
  const reading = openClient(fetchAsLearner)
   .from("notes")
   .select("id")
   .then(({ data, error }) => ({ data, failed: error !== null }));
  await vi.advanceTimersByTimeAsync(120_000);
  return { ...(await reading), askedBy };
 }

 it("fails for a learner whose session cannot be renewed, instead of finding nothing", async () => {
  cookies.set("sb-project-auth-token", expired);
  const unreachable = () => {
   throw new TypeError("Failed to fetch");
  };
  await expect(readNotes(unreachable)).resolves.toEqual({ data: null, failed: true, askedBy: [] });
 });

 it("asks as the learner once the session is renewed", async () => {
  cookies.set("sb-project-auth-token", expired);
  await expect(readNotes(renewSession)).resolves.toEqual({
   data: [],
   failed: false,
   askedBy: ["Bearer new"],
  });
 });

 it("lets a visitor ask", async () => {
  await expect(readNotes(renewSession)).resolves.toEqual({
   data: [],
   failed: false,
   askedBy: ["Bearer publishable"],
  });
 });
});
