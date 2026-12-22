import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

const agreementSchema = z.strictObject({
 revision: z.number().int().nonnegative(),
 stamp: z.string(),
});
const agreementsSchema = z.record(z.string(), agreementSchema);

/** A row's content at the revision this device merged or wrote last. */
export type LearningSyncAgreement = z.output<typeof agreementSchema>;
export type LearningSyncAgreements = ReturnType<typeof openLearningSyncAgreements>;

const noAgreement: LearningSyncAgreement = { revision: 0, stamp: "" };
const noAgreements: z.output<typeof agreementsSchema> = {};

/**
 * Remembers per account which server copy this device has merged, so an unchanged row costs no
 * request and a changed one shows which side changed it. A tab reads this once and then goes by
 * what it merged itself, because only that is on its screen. Losing it costs one read per row.
 */
export function openLearningSyncAgreements(userId: string) {
 const storage = getBrowserStorage();
 const config = {
  key: `hanzihome:learning-sync:v1:${userId}`,
  version: 1,
  schema: agreementsSchema,
  fallback: noAgreements,
 };
 const agreements = new Map(Object.entries(readVersionedStorage(storage, config)));

 return {
  get: (nodeId: string) => agreements.get(nodeId) ?? noAgreement,
  set(nodeId: string, agreement: LearningSyncAgreement) {
   agreements.set(nodeId, agreement);
   const stored = readVersionedStorage(storage, config);
   // Another tab may already have merged a later revision into the same browser storage.
   if ((stored[nodeId]?.revision ?? 0) > agreement.revision) return;
   writeVersionedStorage(storage, config, { ...stored, [nodeId]: agreement });
  },
  forget(nodeId: string) {
   if (!agreements.delete(nodeId)) return;
   const { [nodeId]: _forgotten, ...others } = readVersionedStorage(storage, config);
   writeVersionedStorage(storage, config, others);
  },
 };
}
