import { hashKey, type QueryClient } from "@tanstack/react-query";

import { vocabWeaknessStore } from "@/features/hanzihome/components/review/vocab-weakness-store";
import {
 practiceLedgerQueryKey,
 practiceLedgerStorageKey,
} from "@/features/youtube-shadowing/local/practice-ledger-storage";
import {
 shadowingHistoryQueryKey,
 shadowingHistoryStorageKey,
} from "@/features/youtube-shadowing/local/shadowing-history-storage";

import { openLearningSyncAgreements } from "./learning-sync-agreements";
import { createLearningSyncTransport } from "./learning-sync-api";
import { createLearningSyncEngine } from "./learning-sync-engine";
import {
 practiceLedgerSyncSource,
 shadowingVideoSyncSource,
 vocabWeaknessSyncSource,
} from "./learning-sync-sources";

/** Changes are sent once the learner pauses for this long… */
const QUIET_MS = 20_000;
/** …and at the latest this long after the first one, so steady practice sends little. */
const MAX_WAIT_MS = 120_000;

/**
 * Keeps vocabulary grading and shadowing progress the same on every device of one learner, until
 * `signal` is aborted. It never polls: other devices' changes are fetched at the start, on
 * reconnecting and on coming back to the page, and this device's own are sent after a pause or when
 * the page is hidden.
 */
export function startLearningProgressSync({
 userId,
 queryClient,
 signal,
}: {
 userId: string;
 queryClient: QueryClient;
 signal: AbortSignal;
}) {
 const engine = createLearningSyncEngine({
  sources: [
   vocabWeaknessSyncSource(userId),
   practiceLedgerSyncSource(userId, queryClient),
   shadowingVideoSyncSource(userId, queryClient),
  ],
  transport: createLearningSyncTransport(userId, signal),
  agreements: openLearningSyncAgreements(userId),
  signal,
 });

 let sendTimer = 0;
 let firstChangeAt = 0;
 const send = () => {
  window.clearTimeout(sendTimer);
  firstChangeAt = 0;
  void engine.push();
 };
 const handleChange = () => {
  const now = Date.now();
  firstChangeAt = firstChangeAt || now;
  window.clearTimeout(sendTimer);
  sendTimer = window.setTimeout(
   send,
   Math.max(0, Math.min(QUIET_MS, firstChangeAt + MAX_WAIT_MS - now)),
  );
 };
 const catchUp = () => {
  if (navigator.onLine) void engine.catchUp();
 };
 const handleVisibility = () => {
  if (document.visibilityState === "visible") catchUp();
  else if (firstChangeAt > 0) send();
 };

 document.addEventListener("visibilitychange", handleVisibility, { signal });
 window.addEventListener("focus", catchUp, { signal });
 window.addEventListener("online", catchUp, { signal });

 const vocabSubscription = vocabWeaknessStore.subscribe(handleChange);
 const watchedQueries = [
  practiceLedgerQueryKey(practiceLedgerStorageKey(userId)),
  shadowingHistoryQueryKey(shadowingHistoryStorageKey(userId)),
 ].map((queryKey) => hashKey(queryKey));
 const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
  if (
   event.type === "updated" &&
   event.action.type === "success" &&
   watchedQueries.includes(event.query.queryHash)
  ) {
   handleChange();
  }
 });
 signal.addEventListener("abort", () => {
  window.clearTimeout(sendTimer);
  vocabSubscription.unsubscribe();
  unsubscribeQueries();
 });

 catchUp();
}
