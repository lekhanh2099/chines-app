import { createServerClient, stringToBase64URL } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { publicSupabaseEnv } from "@/lib/env/public";

import { updateSession } from "./middleware";
import { getServerSessionUser } from "./server-session";

const learnerId = "00000000-0000-4000-8000-000000000001";
const signingAlgorithm = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" };
const inAnHour = () => Math.floor(Date.now() / 1_000) + 3_600;
const encode = (value: object) => stringToBase64URL(JSON.stringify(value));

/** A signing key as Supabase Auth publishes it. A new id keeps it out of the client's key cache. */
async function createSigningKey(kid: string = crypto.randomUUID()) {
 const pair = await crypto.subtle.generateKey(signingAlgorithm, true, ["sign", "verify"]);
 const published = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid, alg: "ES256" };
 return { kid, privateKey: pair.privateKey, published };
}

async function signToken({
 key,
 sub = learnerId,
}: {
 key: Awaited<ReturnType<typeof createSigningKey>>;
 sub?: string;
}) {
 const header = encode({ alg: "ES256", kid: key.kid, typ: "JWT" });
 const content = `${header}.${encode({ sub, role: "authenticated", exp: inAnHour() })}`;
 const signature = await crypto.subtle.sign(
  signingAlgorithm,
  key.privateKey,
  new TextEncoder().encode(content),
 );
 return `${content}.${Buffer.from(signature).toString("base64url")}`;
}

function session(accessToken: string, expiresAt = inAnHour()) {
 return {
  access_token: accessToken,
  refresh_token: "refresh",
  token_type: "bearer",
  expires_in: 3_600,
  expires_at: expiresAt,
  user: { id: "someone-else" },
 };
}

function sessionCookie(content: ReturnType<typeof session>) {
 return { name: "sb-example-auth-token", value: `base64-${encode(content)}` };
}

const setAll = vi.fn();
function openClient(cookies: ReturnType<typeof sessionCookie>[]) {
 return createServerClient(publicSupabaseEnv.url, publicSupabaseEnv.key, {
  cookies: { getAll: () => cookies, setAll },
 });
}

const server = vi.fn<typeof fetch>();
const requestedPaths = () => server.mock.calls.map(([input]) => new URL(String(input)).pathname);
const keysPath = "/auth/v1/.well-known/jwks.json";
const publishKeys = (...keys: Awaited<ReturnType<typeof createSigningKey>>[]) =>
 Response.json({ keys: keys.map((key) => key.published) });

beforeEach(() => {
 server.mockReset();
 setAll.mockReset();
 vi.stubGlobal("fetch", server);
});

afterEach(() => {
 vi.unstubAllGlobals();
});

describe("getServerSessionUser", () => {
 it("knows the learner from the token, without asking Supabase Auth about each request", async () => {
  const key = await createSigningKey();
  const cookies = [sessionCookie(session(await signToken({ key })))];
  server.mockResolvedValueOnce(publishKeys(key));

  for (let request = 0; request < 3; request += 1) {
   await expect(getServerSessionUser(openClient(cookies))).resolves.toEqual({ id: learnerId });
  }

  expect(requestedPaths()).toEqual([keysPath]);
 });

 it("rejects a token that this project did not sign", async () => {
  const key = await createSigningKey();
  const forged = await signToken({ key: await createSigningKey(key.kid) });
  server.mockResolvedValueOnce(publishKeys(key));

  await expect(
   getServerSessionUser(openClient([sessionCookie(session(forged))])),
  ).resolves.toBeNull();
 });

 it("rejects a token whose learner was changed", async () => {
  const key = await createSigningKey();
  const [header, , signature] = (await signToken({ key })).split(".");
  const [, otherLearner] = (await signToken({ key, sub: "another-learner" })).split(".");
  server.mockResolvedValueOnce(publishKeys(key));

  await expect(
   getServerSessionUser(
    openClient([sessionCookie(session(`${header}.${otherLearner}.${signature}`))]),
   ),
  ).resolves.toBeNull();
 });

 it.each(["", "not-a-token", "YWJj.YWJj.YWJj"])(
  "treats the unreadable token %j as signed out",
  async (token) => {
   await expect(
    getServerSessionUser(openClient([sessionCookie(session(token))])),
   ).resolves.toBeNull();
  },
 );

 it("asks Supabase about a token signed with a shared secret", async () => {
  const claims = encode({ sub: learnerId, role: "authenticated", exp: inAnHour() });
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${claims}.c2lnbmF0dXJl`;
  const supabase = openClient([sessionCookie(session(token))]);

  server.mockResolvedValueOnce(Response.json({ id: learnerId }));
  await expect(getServerSessionUser(supabase)).resolves.toEqual({ id: learnerId });

  server.mockResolvedValueOnce(Response.json({ error_code: "bad_jwt" }, { status: 403 }));
  await expect(getServerSessionUser(supabase)).resolves.toBeNull();
  expect(requestedPaths()).toEqual(["/auth/v1/user", "/auth/v1/user"]);
 });
});

describe("the session check of a page", () => {
 const openPage = (cookie = "") =>
  updateSession(new NextRequest("https://study.example/vi/inspector", { headers: { cookie } }));

 it("opens the page for a signed-in learner and sends a visitor to the login page", async () => {
  const key = await createSigningKey();
  const { name, value } = sessionCookie(session(await signToken({ key })));
  server.mockResolvedValueOnce(publishKeys(key));

  const page = await openPage(`${name}=${value}`);
  expect(page.status).toBe(200);

  const login = await openPage();
  expect(login.status).toBe(307);
  expect(login.headers.get("location")).toBe(
   "https://study.example/vi/login?next=%2Fvi%2Finspector",
  );
 });

 it("renews an expired session and keeps it in the cookies of the response", async () => {
  const key = await createSigningKey();
  const renewed = session(await signToken({ key }));
  const { name, value } = sessionCookie(session("expired", 1));
  server.mockImplementation(async (input) =>
   new URL(String(input)).pathname === keysPath ? publishKeys(key) : Response.json(renewed),
  );

  const page = await openPage(`${name}=${value}`);

  expect(page.status).toBe(200);
  expect(requestedPaths()).toEqual(["/auth/v1/token", keysPath]);
  expect(page.cookies.get(name)?.value).toBe(sessionCookie(renewed).value);
 });
});
