import {
 getLearningSyncDocument,
 listLearningSyncRows,
 saveLearningSyncDocument,
} from "@/features/personal-learning/sync/learning-sync-repository.server";
import {
 learningSyncNodeIdSchema,
 learningSyncWriteSchema,
} from "@/features/personal-learning/sync/learning-sync.schemas";
import {
 apiError,
 privateNoStoreJson,
 requireAuthenticatedRoute,
 verifyExpectedAuthenticatedOwner,
} from "@/lib/api/authenticated-route";
import type { JsonFieldValue } from "@/types/json";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Without `nodeId`: which synced rows the learner has. With it: that row's content. */
export async function GET(request: Request) {
 const auth = await requireAuthenticatedRoute();
 if (!auth.authenticated) return auth.response;
 const ownerError = verifyExpectedAuthenticatedOwner(request, auth.context);
 if (ownerError) return ownerError;

 const query = new URL(request.url).searchParams;
 try {
  if (!query.has("nodeId")) {
   return privateNoStoreJson({ documents: await listLearningSyncRows(auth.context) });
  }
  const nodeId = learningSyncNodeIdSchema.safeParse(query.get("nodeId"));
  if (!nodeId.success) return apiError("Invalid learning sync query", 400, "INVALID_QUERY");
  const document = await getLearningSyncDocument(nodeId.data, auth.context);
  return document
   ? privateNoStoreJson(document)
   : apiError("Learning sync document not found", 404, "LEARNING_SYNC_NOT_FOUND");
 } catch {
  return apiError("Could not load synced learning data", 503, "LEARNING_SYNC_UNAVAILABLE");
 }
}

export async function PUT(request: Request) {
 const auth = await requireAuthenticatedRoute();
 if (!auth.authenticated) return auth.response;
 const ownerError = verifyExpectedAuthenticatedOwner(request, auth.context);
 if (ownerError) return ownerError;

 const body: JsonFieldValue = await request.json().catch(() => null);
 const write = learningSyncWriteSchema.safeParse(body);
 if (!write.success) return apiError("Invalid learning sync payload", 400, "INVALID_PAYLOAD");

 try {
  const revision = await saveLearningSyncDocument(write.data, auth.context);
  return revision > 0
   ? privateNoStoreJson({ revision })
   : apiError("Synced learning data changed on another device", 409, "LEARNING_SYNC_CONFLICT");
 } catch {
  return apiError("Could not save synced learning data", 503, "LEARNING_SYNC_UNAVAILABLE");
 }
}
