import { decodeJson, encodeJson } from "@/lib/schema/storage";

import {
 emptyPracticeLedger,
 practiceLedgerSchema,
 type PracticeLedger,
} from "../model/practice-ledger";

/** `owner` is the signed-in learner's id, or "guest". */
export function practiceLedgerStorageKey(owner: string) {
 return `hanzihome:shadowing-practice:v1:${owner}`;
}

export function practiceLedgerQueryKey(storageKey: string) {
 return ["youtube-shadowing", "practice-ledger", storageKey];
}

export function readPracticeLedger(storageKey: string): PracticeLedger {
 try {
  return (
   decodeJson(window.localStorage.getItem(storageKey) ?? "", practiceLedgerSchema) ??
   emptyPracticeLedger
  );
 } catch {
  return emptyPracticeLedger;
 }
}

/** False when the ledger is not valid; throws when the browser refuses to store it. */
export function writePracticeLedger(storageKey: string, ledger: PracticeLedger) {
 const encoded = encodeJson(ledger, practiceLedgerSchema);
 if (!encoded) return false;
 window.localStorage.setItem(storageKey, encoded);
 return true;
}
