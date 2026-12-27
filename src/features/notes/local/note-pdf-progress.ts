import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

const RECENT_LIMIT = 20;

const recentStorage = {
 key: "hanzihome:note-pdf-recent",
 version: 1,
 schema: z.array(z.string()).max(RECENT_LIMIT),
 fallback: new Array<string>(),
};

function lastPageKey(attachmentId: string) {
 return `hanzihome:note-pdf-page:${attachmentId}`;
}

/** The page this device last showed of a PDF; 0 when it was never opened here. */
function storedPage(attachmentId: string) {
 const stored = Number(getBrowserStorage()?.getItem(lastPageKey(attachmentId)));
 return Number.isInteger(stored) && stored > 0 ? stored : 0;
}

export function readLastPdfPage(attachmentId: string, pageCount: number) {
 const page = storedPage(attachmentId);
 return page >= 1 && page <= pageCount ? page : 1;
}

export function writeLastPdfPage(attachmentId: string, page: number) {
 try {
  getBrowserStorage()?.setItem(lastPageKey(attachmentId), String(page));
 } catch {
  // Remembering the page is a convenience only.
 }
}

/** Puts a PDF first among the ones opened on this device. */
export function markPdfOpened(attachmentId: string) {
 const recent = readVersionedStorage(getBrowserStorage(), recentStorage);
 writeVersionedStorage(
  getBrowserStorage(),
  recentStorage,
  [attachmentId, ...recent.filter((id) => id !== attachmentId)].slice(0, RECENT_LIMIT),
 );
}

/** PDFs opened on this device with the page to go on from, latest first. */
export function getPdfsInProgress<T extends { id: string; page_count: number }>(
 attachments: T[],
 limit: number,
) {
 const recent = readVersionedStorage(getBrowserStorage(), recentStorage);
 // PDFs opened before this list was kept have a page but no place in it: they go last.
 const place = (id: string) => {
  const index = recent.indexOf(id);
  return index < 0 ? recent.length : index;
 };
 return attachments
  .filter((attachment) => storedPage(attachment.id) > 0)
  .sort((left, right) => place(left.id) - place(right.id))
  .slice(0, limit)
  .map((attachment) => ({
   attachment,
   page: readLastPdfPage(attachment.id, attachment.page_count),
  }));
}
