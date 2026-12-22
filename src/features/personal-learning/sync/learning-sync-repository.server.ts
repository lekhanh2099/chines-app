import "server-only";

import type { AuthenticatedRouteContext } from "@/lib/api/authenticated-route";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";

import {
 LEARNING_SYNC_NODE_PREFIX,
 type LearningSyncDocument,
 type LearningSyncRow,
 type LearningSyncWrite,
} from "./learning-sync.schemas";

const table = "hanzihome_personal_learning_state";
const MAX_LISTED_ROWS = 1000;
const UNIQUE_VIOLATION = "23505";

export async function listLearningSyncRows(
 context: AuthenticatedRouteContext,
): Promise<LearningSyncRow[]> {
 const { data, error } = await createServiceRoleSupabaseClient()
  .from(table)
  .select("node_id, revision")
  .eq("user_id", context.user.id)
  .like("node_id", `${LEARNING_SYNC_NODE_PREFIX}%`)
  .order("updated_at", { ascending: false })
  .limit(MAX_LISTED_ROWS);
 if (error) throw new Error(error.message);
 return data.map((row) => ({ nodeId: row.node_id, revision: row.revision }));
}

export async function getLearningSyncDocument(nodeId: string, context: AuthenticatedRouteContext) {
 const { data, error } = await createServiceRoleSupabaseClient()
  .from(table)
  .select("revision, state")
  .eq("user_id", context.user.id)
  .eq("node_id", nodeId)
  .maybeSingle();
 if (error) throw new Error(error.message);
 return data;
}

/**
 * Replaces the revision the device last saw and returns the new one, or 0 when the row has changed
 * since. A new row starts at revision 1, so "no row yet" and "just created on another device" stay
 * apart; the reader's save function starts at 0 and would overwrite the other device's row.
 */
export async function saveLearningSyncDocument(
 { nodeId, expectedRevision, state }: LearningSyncWrite,
 context: AuthenticatedRouteContext,
): Promise<LearningSyncDocument["revision"]> {
 const rows = createServiceRoleSupabaseClient().from(table);
 const revision = expectedRevision + 1;
 if (expectedRevision === 0) {
  const { error } = await rows.insert({
   user_id: context.user.id,
   node_id: nodeId,
   state,
   revision,
  });
  if (error?.code === UNIQUE_VIOLATION) return 0;
  if (error) throw new Error(error.message);
  return revision;
 }
 const { data, error } = await rows
  .update({ state, revision })
  .eq("user_id", context.user.id)
  .eq("node_id", nodeId)
  .eq("revision", expectedRevision)
  .select("revision")
  .maybeSingle();
 if (error) throw new Error(error.message);
 return data?.revision ?? 0;
}
