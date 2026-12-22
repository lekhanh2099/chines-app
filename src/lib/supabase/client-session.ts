import { combineChunks, stringFromBase64URL } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { publicSupabaseEnv } from "@/lib/env/public";
import { JsonObjectSchema } from "@/types/json";

/** A renewal that takes longer has no working connection; Supabase then keeps trying for 25 s. */
const RENEWAL_WAIT_MS = 3_000;

const storedSessionPrefix = "base64-";
const storedSessionSchema = z.object({
 user: z.object({
  id: z.string().min(1),
  aud: z.string(),
  created_at: z.string(),
  email: z.string().optional(),
  app_metadata: JsonObjectSchema,
  user_metadata: JsonObjectSchema,
 }),
});

/** Reads the learner from the session cookie itself, whether or not the session has expired. */
async function readStoredUser() {
 const cookies = new Map(
  document.cookie.split("; ").map((cookie) => {
   const nameEnd = cookie.indexOf("=");
   return [cookie.slice(0, nameEnd), cookie.slice(nameEnd + 1)];
  }),
 );
 const [project] = new URL(publicSupabaseEnv.url).hostname.split(".");
 try {
  const session = await combineChunks(`sb-${project}-auth-token`, (name) => cookies.get(name));
  if (!session?.startsWith(storedSessionPrefix)) return null;

  const content = JSON.parse(stringFromBase64URL(session.slice(storedSessionPrefix.length)));
  return storedSessionSchema.parse(content).user;
 } catch {
  return null;
 }
}

/**
 * The signed-in learner, or null. Supabase also reports no session while an expired one cannot be
 * renewed, on a connection that does not work for example. It is still the same learner, and what
 * they study must stay under their account: Supabase removes the cookie once a session is over.
 */
export async function getClientSessionUser(supabase: {
 auth: Pick<SupabaseClient["auth"], "getSession">;
}) {
 if (navigator.onLine === false) return readStoredUser();

 const tooLate = new Promise<undefined>((resolve) => setTimeout(resolve, RENEWAL_WAIT_MS));
 const renewed = supabase.auth.getSession().catch(() => undefined);
 const answer = await Promise.race([renewed, tooLate]);
 return answer?.data.session?.user ?? readStoredUser();
}

/**
 * Supabase sends a request as a visitor while it cannot renew a session. The database then hides
 * every row, which looks like an account without data, so for a learner such a request fails as it
 * would without a network.
 */
export const fetchAsLearner: typeof fetch = async (input, init) => {
 const asVisitor =
  new Headers(init?.headers).get("Authorization") === `Bearer ${publicSupabaseEnv.key}`;
 const isAuthRequest = new URL(String(input)).pathname.includes("/auth/v1/");
 if (asVisitor && !isAuthRequest && (await readStoredUser())) {
  throw new TypeError("The session of this learner is not renewed yet");
 }
 return fetch(input, init);
};
