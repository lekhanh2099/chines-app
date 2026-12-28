import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The signed-in learner of a request, or null. The signature of the session token proves who it is,
 * so pages and API calls do not wait for Supabase Auth. A session that was ended elsewhere keeps
 * working here until its token expires, within the hour, as it does in the database itself. Routes
 * where that matters, such as saved API keys and publishing, call `getUser()`, which asks Supabase.
 */
export async function getServerSessionUser(supabase: {
 auth: Pick<SupabaseClient["auth"], "getClaims">;
}) {
 // A cookie that holds no readable token throws, and it is as good as no session.
 const { data } = await supabase.auth.getClaims().catch(() => ({ data: null }));
 const id = data?.claims.sub;
 return id ? { id } : null;
}
