import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/supabase.generated";

const CAPABILITY_CACHE_TTL_MS = 60_000;
const CAPABILITY_CACHE_MAX_ENTRIES = 1_000;
const capabilityCache = new Map<string, { allowed: boolean; expiresAt: number }>();

export async function hasHanziHomeContentCapability(
 supabase: SupabaseClient<Database>,
 userId: string,
): Promise<boolean> {
 const now = Date.now();
 const cached = capabilityCache.get(userId);
 if (cached !== undefined && cached.expiresAt > now) {
  return cached.allowed;
 }

 const { data, error } = await supabase
  .from("hanzihome_content_roles")
  .select("role")
  .eq("user_id", userId)
  .maybeSingle();

 if (error) throw new Error(error.message);
 const allowed = data?.role === "editor" || data?.role === "admin";
 if (capabilityCache.size >= CAPABILITY_CACHE_MAX_ENTRIES) {
  const oldestKey = capabilityCache.keys().next().value;
  if (oldestKey !== undefined) capabilityCache.delete(oldestKey);
 }
 capabilityCache.set(userId, { allowed, expiresAt: now + CAPABILITY_CACHE_TTL_MS });
 return allowed;
}
