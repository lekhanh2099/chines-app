import type { NoteTab } from "@/stores/notes/note-tabs-store";

export const NOTE_TAB_WIDTH_PX = 132;
export const ACTIVE_NOTE_TAB_WIDTH_PX = 200;
/** The open note when no other tab is beside it. */
export const LONE_NOTE_TAB_WIDTH_PX = 312;
const TAB_GAP_PX = 4;

/** The tabs that fit in `width`: always the active one, then its neighbours, in tab order. */
export function getVisibleNoteTabs(tabs: NoteTab[], activeNoteId: string, width: number) {
 const others = Math.max(
  0,
  Math.floor((width - ACTIVE_NOTE_TAB_WIDTH_PX) / (NOTE_TAB_WIDTH_PX + TAB_GAP_PX)),
 );
 const activeIndex = Math.max(
  0,
  tabs.findIndex((tab) => tab.noteId === activeNoteId),
 );
 const count = Math.min(tabs.length, others + 1);
 const start = Math.min(Math.max(0, activeIndex - others + 1), tabs.length - count, activeIndex);
 return tabs.slice(start, start + count);
}
