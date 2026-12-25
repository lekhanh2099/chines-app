import type { QueryClient } from "@tanstack/react-query";
import { z } from "zod";

import {
 addVocabWeakness,
 openVocabWeakness,
 readVocabWeakness,
 vocabWeaknessMapSchema,
 vocabWeaknessStamp,
 vocabWeaknessStorageKey,
} from "@/features/hanzihome/components/review/vocab-weakness-store";
import { listeningPlaylistSchema } from "@/features/passive-listening/model/listening-playlist.schemas";
import { listeningPlaylistsStamp } from "@/features/passive-listening/model/listening-playlists";
import {
 addListeningPlaylists,
 listeningLibraryStore,
 readListeningPlaylists,
} from "@/features/passive-listening/runtime/listening-library-store";
import {
 practiceLedgerQueryKey,
 practiceLedgerStorageKey,
 readPracticeLedger,
 writePracticeLedger,
} from "@/features/youtube-shadowing/local/practice-ledger-storage";
import {
 readShadowingHistory,
 shadowingHistoryQueryKey,
 shadowingHistoryStorageKey,
 writeShadowingHistory,
} from "@/features/youtube-shadowing/local/shadowing-history-storage";
import {
 emptyPracticeLedger,
 mergePracticeLedgers,
 practiceLedgerSchema,
 type PracticeLedger,
} from "@/features/youtube-shadowing/model/practice-ledger";
import {
 mergeShadowingProgress,
 newestProgressFirst,
 shadowingProgressStamp,
} from "@/features/youtube-shadowing/model/shadowing-progress-merge";
import { shadowingProgressSchema } from "@/features/youtube-shadowing/model/youtube-transcript.schemas";
import { decodeJson } from "@/lib/schema/storage";

import type { LearningSyncSource } from "./learning-sync-engine";
import {
 LISTENING_PLAYLISTS_NODE_ID,
 SHADOWING_PRACTICE_NODE_ID,
 SHADOWING_VIDEO_NODE_PREFIX,
 VOCAB_WEAKNESS_NODE_ID,
} from "./learning-sync.schemas";

/** Every saved video is a row with its whole script, so only the latest ones travel. */
const MAX_SYNCED_VIDEOS = 30;

const vocabWeaknessDocumentSchema = z.strictObject({ words: vocabWeaknessMapSchema });

/** `{ words }`: the grading of every word answered in word dictation. */
export function vocabWeaknessSyncSource(userId: string): LearningSyncSource {
 const storageKey = vocabWeaknessStorageKey(userId);
 openVocabWeakness(storageKey);
 return {
  nodeIds: () => [VOCAB_WEAKNESS_NODE_ID],
  stamp() {
   const words = readVocabWeakness(storageKey);
   return Object.keys(words).length === 0 ? "" : vocabWeaknessStamp(words);
  },
  read: () => ({ words: readVocabWeakness(storageKey) }),
  merge(_nodeId, copy) {
   const stored = vocabWeaknessDocumentSchema.safeParse(copy);
   if (!stored.success) return "";
   addVocabWeakness(storageKey, stored.data.words);
   return vocabWeaknessStamp(stored.data.words);
  },
 };
}

/** The ledger itself in one fixed order, so that a later merge can tell which side changed it. */
function practiceLedgerStamp(ledger: PracticeLedger) {
 return JSON.stringify(mergePracticeLedgers(ledger, emptyPracticeLedger, emptyPracticeLedger));
}

/** The self-ratings of every video and the days practised, as stored on the device. */
export function practiceLedgerSyncSource(
 userId: string,
 queryClient: QueryClient,
): LearningSyncSource {
 const storageKey = practiceLedgerStorageKey(userId);
 return {
  nodeIds: () => [SHADOWING_PRACTICE_NODE_ID],
  stamp() {
   const ledger = readPracticeLedger(storageKey);
   return ledger.sessions.length + ledger.practiceDates.length === 0
    ? ""
    : practiceLedgerStamp(ledger);
  },
  read: () => readPracticeLedger(storageKey),
  merge(_nodeId, copy, agreedStamp) {
   const stored = practiceLedgerSchema.safeParse(copy);
   if (!stored.success) return "";
   const local = readPracticeLedger(storageKey);
   const agreed = decodeJson(agreedStamp, practiceLedgerSchema) ?? emptyPracticeLedger;
   const merged = mergePracticeLedgers(local, stored.data, agreed);
   if (practiceLedgerStamp(merged) !== practiceLedgerStamp(local)) {
    writePracticeLedger(storageKey, merged);
   }
   // Also when nothing was written: another tab may have stored this copy already.
   queryClient.setQueryData(practiceLedgerQueryKey(storageKey), merged);
   return practiceLedgerStamp(stored.data);
  },
 };
}

/** One row per saved video: position, script and translation, without the timing of each word. */
export function shadowingVideoSyncSource(
 userId: string,
 queryClient: QueryClient,
): LearningSyncSource {
 const storageKey = shadowingHistoryStorageKey(userId);
 const nodeIdOf = (videoId: string) => `${SHADOWING_VIDEO_NODE_PREFIX}${videoId}`;
 const findEntry = (nodeId: string) =>
  readShadowingHistory(storageKey).find((entry) => nodeIdOf(entry.videoId) === nodeId);
 return {
  nodeIds(serverNodeIds) {
   const latest = (nodeIds: string[]) => nodeIds.slice(0, MAX_SYNCED_VIDEOS);
   const onServer = latest(
    serverNodeIds.filter((nodeId) => nodeId.startsWith(SHADOWING_VIDEO_NODE_PREFIX)),
   );
   const onDevice = latest(
    readShadowingHistory(storageKey).map((entry) => nodeIdOf(entry.videoId)),
   );
   // The server knows which rows are the latest by when they were sent, so the latest goes last.
   return [...onServer.filter((nodeId) => !onDevice.includes(nodeId)), ...onDevice.toReversed()];
  },
  stamp(nodeId) {
   const entry = findEntry(nodeId);
   return entry ? shadowingProgressStamp(entry) : "";
  },
  read(nodeId) {
   const entry = findEntry(nodeId);
   if (!entry) return {};
   // The timing of each word is most of a script's size and is estimated where it is missing.
   const segments = entry.segments.map(({ startMs, endMs, text }) => ({ startMs, endMs, text }));
   return { ...entry, segments };
  },
  merge(nodeId, copy, agreedStamp) {
   const stored = shadowingProgressSchema.safeParse(copy);
   if (!stored.success || nodeIdOf(stored.data.videoId) !== nodeId) return "";
   const local = findEntry(nodeId);
   const merged = local ? mergeShadowingProgress(local, stored.data, agreedStamp) : stored.data;
   if (!local || shadowingProgressStamp(merged) !== shadowingProgressStamp(local)) {
    const others = readShadowingHistory(storageKey).filter((entry) => entry !== local);
    writeShadowingHistory(storageKey, [merged, ...others].toSorted(newestProgressFirst));
   }
   queryClient.setQueryData(shadowingHistoryQueryKey(storageKey), readShadowingHistory(storageKey));
   return shadowingProgressStamp(stored.data);
  },
 };
}

const listeningPlaylistsDocumentSchema = z.strictObject({
 playlists: z.array(listeningPlaylistSchema),
});

/** `{ playlists }`: the learner's listening playlists, the deleted ones as empty entries. */
export function listeningPlaylistsSyncSource(userId: string): LearningSyncSource {
 listeningLibraryStore.actions.open(userId);
 return {
  nodeIds: () => [LISTENING_PLAYLISTS_NODE_ID],
  stamp() {
   const playlists = readListeningPlaylists(userId);
   return playlists.length === 0 ? "" : listeningPlaylistsStamp(playlists);
  },
  read: () => ({ playlists: readListeningPlaylists(userId) }),
  merge(_nodeId, copy) {
   const stored = listeningPlaylistsDocumentSchema.safeParse(copy);
   if (!stored.success) return "";
   addListeningPlaylists(userId, stored.data.playlists);
   return listeningPlaylistsStamp(stored.data.playlists);
  },
 };
}
