import { decodeJson } from "@/lib/schema/storage";

import {
 shadowingHistorySchema,
 type ShadowingProgress,
} from "../model/youtube-transcript.schemas";

/** `owner` is the signed-in learner's id, or "guest". */
export function shadowingHistoryStorageKey(owner: string) {
 return `hanzihome:shadowing-progress:v1:${owner}`;
}

export function shadowingHistoryQueryKey(storageKey: string) {
 return ["youtube-shadowing", "progress", storageKey];
}

/**
 * The text last read or written, with the list it holds. The list carries every saved script, so
 * parsing it again for each rated sentence would take a slow phone a noticeable moment.
 */
let latest: { text: string; history: ShadowingProgress[] } = { text: "", history: [] };

export function readShadowingHistory(storageKey: string): ShadowingProgress[] {
 try {
  const text = window.localStorage.getItem(storageKey) ?? "";
  if (text !== latest.text) {
   latest = { text, history: decodeJson(text, shadowingHistorySchema) ?? [] };
  }
  return latest.history;
 } catch {
  return [];
 }
}

/** Expects valid entries; throws when the browser refuses to store them. */
export function writeShadowingHistory(storageKey: string, history: ShadowingProgress[]) {
 const text = JSON.stringify(history);
 window.localStorage.setItem(storageKey, text);
 latest = { text, history };
}
