import type { JsonFieldValue } from "@/types/json";

import type { LearningSyncTransport } from "./learning-sync-engine";
import {
 learningSyncDocumentSchema,
 learningSyncListResponseSchema,
 learningSyncWriteResponseSchema,
} from "./learning-sync.schemas";

const endpoint = "/api/personal-learning/sync";
/** Browsers let a page send this much in requests that finish after it is closed. */
const MAX_KEEPALIVE_BYTES = 60_000;

/** The learner's rows over HTTP. `signal` stops requests that are still running at sign-out. */
export function createLearningSyncTransport(
 ownerUserId: string,
 signal: AbortSignal,
): LearningSyncTransport {
 const ownerHeaders = { "X-HanziHome-Owner-Id": ownerUserId };
 let keepaliveBytes = 0;

 const load = async (search = ""): Promise<JsonFieldValue> => {
  const response = await fetch(`${endpoint}${search}`, {
   cache: "no-store",
   headers: ownerHeaders,
   signal,
  });
  if (!response.ok) throw new Error(`Learning sync answered ${response.status}`);
  return response.json();
 };

 return {
  list: async () => learningSyncListResponseSchema.parse(await load()).documents,
  read: async (nodeId) =>
   learningSyncDocumentSchema.parse(await load(`?nodeId=${encodeURIComponent(nodeId)}`)),
  async write(write) {
   const body = new TextEncoder().encode(JSON.stringify(write));
   const keepalive = keepaliveBytes + body.byteLength <= MAX_KEEPALIVE_BYTES;
   if (keepalive) keepaliveBytes += body.byteLength;
   try {
    const response = await fetch(endpoint, {
     method: "PUT",
     headers: { "Content-Type": "application/json", ...ownerHeaders },
     body,
     keepalive,
     signal,
    });
    if (response.status === 409) return 0;
    if (!response.ok) throw new Error(`Learning sync answered ${response.status}`);
    return learningSyncWriteResponseSchema.parse(await response.json()).revision;
   } finally {
    if (keepalive) keepaliveBytes -= body.byteLength;
   }
  },
 };
}
