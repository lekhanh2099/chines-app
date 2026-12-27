"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefCallback } from "react";
import { useSelector } from "@tanstack/react-store";
import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";

import { NoteEditorPanel } from "@/features/notes/components/NoteEditorPanel";
import { NoteHeader } from "@/features/notes/components/NoteHeader";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Typography } from "@/components/ui/display/typography";
import { useNotesList } from "@/features/notes/hooks/useNotesList";
import { usePathname, useRouter } from "@/i18n/navigation";
import { mergeSelectableNotes } from "@/features/notes/note-library-utils";
import { focusModeStore } from "@/stores/shell/focus-mode-store";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";
import { noteTabsStore } from "@/stores/notes/note-tabs-store";

const OpenNoteTabDetailSchema = z.object({
 noteId: z.string(),
 noteTitle: z.string(),
});

interface NoteTabContainerProps {
 /** If provided, ensure this note is opened + active on mount */
 initialNoteId?: string;
 initialTitle?: string;
}

export function NoteTabContainer({ initialNoteId, initialTitle }: NoteTabContainerProps) {
 const t = useTranslations("Notes.tabs");
 const tabs = useSelector(noteTabsStore, (state) => state.tabs);
 const activeNoteId = useSelector(noteTabsStore, (state) => state.activeNoteId);
 const hasHydrated = useSelector(noteTabsStore, (state) => state.hasHydrated);
 const ownerId = useSelector(noteTabsStore, (state) => state.ownerId);
 const { hydrate: hydrateTabs, openTab } = noteTabsStore.actions;
 const focusModeEnabled = useSelector(focusModeStore, (state) => state.enabled);
 const { setContent: setHeaderToolbar, clearContent: clearHeaderToolbar } =
  headerToolbarStore.actions;
 const { data: notes } = useNotesList();
 const router = useRouter();
 const pathname = usePathname();
 const hadTabsRef = useRef(false);
 const [headerSlot, setHeaderSlot] = useState<HTMLElement>();
 const headerSlotRef: RefCallback<HTMLDivElement> = useCallback(
  (element) => setHeaderSlot(element ?? undefined),
  [],
 );

 const selectableNotes = useMemo(
  () => mergeSelectableNotes(focusModeEnabled ? [] : (notes ?? []), tabs, t("untitled")),
  [focusModeEnabled, notes, t, tabs],
 );

 useEffect(() => {
  setHeaderToolbar(
   <NoteHeader
    notes={selectableNotes}
    focusLocked={focusModeEnabled}
    onSelectNote={(noteId) => {
     const note = selectableNotes.find((item) => item.id === noteId);
     if (focusModeEnabled && !tabs.some((tab) => tab.noteId === noteId)) {
      toast.warning(t("focusSelectBlocked"));
      return;
     }
     openTab(noteId, note?.title || t("untitled"));
    }}
    onCreateNote={() => router.push("/notes?action=new")}
    actionsRef={headerSlotRef}
   />,
  );

  return () => clearHeaderToolbar();
 }, [
  clearHeaderToolbar,
  focusModeEnabled,
  headerSlotRef,
  openTab,
  router,
  selectableNotes,
  setHeaderToolbar,
  t,
  tabs,
 ]);

 useEffect(() => {
  hydrateTabs();
 }, [hydrateTabs]);

 useEffect(() => {
  if (tabs.length > 0) hadTabsRef.current = true;
 }, [tabs.length]);

 useEffect(() => {
  if (initialNoteId && ownerId) {
   openTab(initialNoteId, initialTitle);
  }
  // Open the route after the authenticated tab owner resolves.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [initialNoteId, ownerId]); // oxlint-disable-line react-hooks-eslint/exhaustive-deps

 useEffect(() => {
  const handler = (event: Event) => {
   if (!(event instanceof CustomEvent)) return;
   const detail = OpenNoteTabDetailSchema.safeParse(event.detail);
   if (!detail.success) return;
   const { noteId, noteTitle } = detail.data;
   if (!noteId) return;

   if (focusModeEnabled && !noteTabsStore.get().tabs.some((tab) => tab.noteId === noteId)) {
    toast.warning(t("focusOpenBlocked"));
    return;
   }

   openTab(noteId, noteTitle);
   router.replace(`/notes/${noteId}`, { scroll: false });
  };
  window.addEventListener("open-note-tab", handler);
  return () => window.removeEventListener("open-note-tab", handler);
 }, [focusModeEnabled, openTab, router, t]);

 useEffect(() => {
  if (!activeNoteId) return;
  if (noteTabsStore.get().activeNoteId !== activeNoteId) return;
  const expected = `/notes/${activeNoteId}`;
  if (pathname !== expected) {
   router.replace(expected, { scroll: false });
  }
 }, [activeNoteId, pathname, router]);

 useEffect(() => {
  if (tabs.length === 0 && hadTabsRef.current) {
   router.replace("/notes?view=all");
  }
 }, [tabs.length, router]);

 if (!hasHydrated || (initialNoteId && tabs.length === 0)) {
  return <AppLoading variant="page" className="h-full" />;
 }

 if (tabs.length === 0) {
  return (
   <div className="flex h-full flex-col items-center justify-center gap-3 bg-bg-primary text-text-muted">
    <FileText className="size-10 opacity-40" />
    <Typography as="p" variant="bodySmall">
     {t("empty")}
    </Typography>
   </div>
  );
 }

 return (
  <div className="relative h-full min-h-0 overflow-hidden bg-bg-primary">
   {tabs.map((tab) => (
    <NoteEditorPanel
     key={tab.noteId}
     noteId={tab.noteId}
     isVisible={tab.noteId === activeNoteId}
     headerSlot={headerSlot}
    />
   ))}
  </div>
 );
}
