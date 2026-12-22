import type { JsonObject } from "@/types/json";

import type { LearningSyncAgreements } from "./learning-sync-agreements";
import type {
 LearningSyncDocument,
 LearningSyncRow,
 LearningSyncWrite,
} from "./learning-sync.schemas";

/** One kind of learning record: which rows it uses and how this device reads and merges them. */
export type LearningSyncSource = {
 /** Rows to compare. `serverNodeIds` are the learner's rows on the server, latest change first. */
 nodeIds: (serverNodeIds: readonly string[]) => readonly string[];
 /** Identifies the content this device holds for a row; "" when it holds nothing. */
 stamp: (nodeId: string) => string;
 read: (nodeId: string) => JsonObject;
 /**
  * Merges the server's copy into this device and returns the stamp of that copy, or "" when this
  * version of the app cannot read it. `agreedStamp` is the stamp of the copy merged before it.
  * Throws when the browser refuses to store the result.
  */
 merge: (nodeId: string, copy: JsonObject, agreedStamp: string) => string;
};

export type LearningSyncTransport = {
 list: () => Promise<readonly LearningSyncRow[]>;
 read: (nodeId: string) => Promise<LearningSyncDocument>;
 /** The new revision, or 0 when the row is no longer at `expectedRevision`. */
 write: (write: LearningSyncWrite) => Promise<number>;
};

/** Coming back to the page more often than this only sends, it does not fetch. */
const MIN_PULL_INTERVAL_MS = 60_000;
/** A write that keeps losing against other devices waits for the next pass. */
const MAX_WRITES = 3;

/**
 * Keeps this device and the server's rows at the same content. Nothing here deletes: a record that
 * one side lacks is copied to it. Every failure ends the pass quietly, leaves the local data as it
 * is and is made up for by the next pass.
 */
export function createLearningSyncEngine({
 sources,
 transport,
 agreements,
 signal,
}: {
 sources: readonly LearningSyncSource[];
 transport: LearningSyncTransport;
 agreements: LearningSyncAgreements;
 /** Aborted when the learner signs out: nothing is merged or sent afterwards. */
 signal: AbortSignal;
}) {
 let latestPass = Promise.resolve();
 /** When every row was last compared; 0 until that has succeeded once on this page. */
 let pulledAt = 0;

 /** Brings one row and this device to the same content. */
 const settle = async (source: LearningSyncSource, nodeId: string, serverRevision: number) => {
  let mustRead =
   serverRevision > 0 &&
   (serverRevision !== agreements.get(nodeId).revision || source.stamp(nodeId) === "");
  for (let writes = 0; writes < MAX_WRITES; writes += 1) {
   if (mustRead) {
    const copy = await transport.read(nodeId);
    signal.throwIfAborted();
    const stamp = source.merge(nodeId, copy.state, agreements.get(nodeId).stamp);
    if (stamp === "") return;
    agreements.set(nodeId, { revision: copy.revision, stamp });
   }
   const agreed = agreements.get(nodeId);
   const stamp = source.stamp(nodeId);
   if (stamp === "" || stamp === agreed.stamp) return;
   const revision = await transport.write({
    nodeId,
    expectedRevision: agreed.revision,
    state: source.read(nodeId),
   });
   signal.throwIfAborted();
   if (revision > 0) {
    agreements.set(nodeId, { revision, stamp });
    return;
   }
   mustRead = true;
  }
 };

 /** Compares every row; only rows that changed on either side are transferred, one at a time. */
 const pullAll = async () => {
  const rows = await transport.list();
  signal.throwIfAborted();
  const revisions = new Map(rows.map((row) => [row.nodeId, row.revision]));
  for (const source of sources) {
   for (const nodeId of source.nodeIds([...revisions.keys()])) {
    const revision = revisions.get(nodeId) ?? 0;
    // Without a row there is nothing to agree on: this device's copy creates it.
    if (revision === 0) agreements.forget(nodeId);
    await settle(source, nodeId, revision);
   }
  }
  pulledAt = Date.now();
 };

 /** Sends what changed on this device, all at once so that a closing page still gets it out. */
 const pushChanged = async () => {
  await Promise.allSettled(
   sources.flatMap((source) =>
    source.nodeIds([]).map((nodeId) => settle(source, nodeId, agreements.get(nodeId).revision)),
   ),
  );
 };

 /** Passes run one after another, so two of them never write the same row at once. */
 const run = (pass: () => Promise<void>) => {
  latestPass = latestPass
   .then(() => {
    signal.throwIfAborted();
    return pass();
   })
   .catch(() => undefined);
  return latestPass;
 };

 return {
  /** At the start and on coming back: fetches the other devices' changes and sends this one's. */
  catchUp: () =>
   run(() => (Math.abs(Date.now() - pulledAt) < MIN_PULL_INTERVAL_MS ? pushChanged() : pullAll())),
  /** After a change on this device. Until a pull has succeeded, one is tried instead. */
  push: () => run(() => (pulledAt > 0 ? pushChanged() : pullAll())),
 };
}
