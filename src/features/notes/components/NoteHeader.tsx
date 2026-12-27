"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useSelector } from "@tanstack/react-store";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, FileText, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { AppHeaderBreadcrumbLink } from "@/components/layout/header/app-header-breadcrumb";
import { Button } from "@/components/ui/actions/button";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { Typography } from "@/components/ui/display/typography";
import { useNoteLayout } from "@/features/notes/hooks/useNoteLayout";
import type { SelectableNote } from "@/features/notes/note-library-utils";
import {
 ACTIVE_NOTE_TAB_WIDTH_PX,
 getVisibleNoteTabs,
 LONE_NOTE_TAB_WIDTH_PX,
 NOTE_TAB_WIDTH_PX,
} from "@/features/notes/note-tabs-layout";
import { Link } from "@/i18n/navigation";
import { noteTabsStore } from "@/stores/notes/note-tabs-store";

/** Room kept after the tabs for the switcher and the new-note button. */
const TAB_BUTTONS_WIDTH_PX = 88;

/**
 * The open notes in the app's top bar, so a note's name appears once: tabs on a
 * desktop, one title with a menu elsewhere. The open note fills `actionsRef`.
 */
export function NoteHeader({
 notes,
 focusLocked,
 onSelectNote,
 onCreateNote,
 actionsRef,
}: {
 notes: SelectableNote[];
 focusLocked: boolean;
 onSelectNote: (noteId: string) => void;
 onCreateNote: () => void;
 actionsRef: ComponentProps<"div">["ref"];
}) {
 const t = useTranslations("Notes.tabs");
 const { isDesktop } = useNoteLayout();
 const tabs = useSelector(noteTabsStore, (state) => state.tabs);
 const activeNoteId = useSelector(noteTabsStore, (state) => state.activeNoteId);
 const selectedId = activeNoteId ?? tabs[0]?.noteId ?? "";
 const title = tabs.find((tab) => tab.noteId === selectedId)?.title ?? t("selectPlaceholder");
 const stripRef = useRef<HTMLElement>(null);
 const [stripWidth, setStripWidth] = useState(0);
 const visibleTabs = getVisibleNoteTabs(tabs, selectedId, stripWidth - TAB_BUTTONS_WIDTH_PX);
 const activeTabWidth = visibleTabs.length > 1 ? ACTIVE_NOTE_TAB_WIDTH_PX : LONE_NOTE_TAB_WIDTH_PX;
 const hiddenCount = tabs.length - visibleTabs.length;
 const createLabel = focusLocked ? t("focusBlocksNew") : t("openMore");

 useEffect(() => {
  const strip = stripRef.current;
  if (!strip) return;
  const observer = new ResizeObserver(([entry]) => {
   if (entry) setStripWidth(entry.contentRect.width);
  });
  observer.observe(strip);
  return () => observer.disconnect();
 }, [isDesktop]);

 const switcher = (trigger: ReactNode) => (
  <NoteSwitcher
   notes={notes}
   selectedId={selectedId}
   focusLocked={focusLocked}
   onSelectNote={onSelectNote}
   onCreateNote={onCreateNote}
   trigger={trigger}
  />
 );

 return (
  <div className="flex w-full min-w-0 items-center gap-1 sm:gap-1.5">
   {isDesktop ? (
    <>
     <AppHeaderBreadcrumbLink
      href="/notes"
      disabled={focusLocked}
      icon={<ArrowLeft className="h-4 w-4 shrink-0" />}
      title={focusLocked ? t("focusBlocksLeave") : t("back")}
      className="shrink-0"
     >
      {t("back")}
     </AppHeaderBreadcrumbLink>
     <span className="h-6 w-px shrink-0 bg-border-subtle" aria-hidden="true" />
     <nav
      ref={stripRef}
      aria-label={t("openTabs")}
      className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden"
     >
      {visibleTabs.map((tab) => {
       const active = tab.noteId === selectedId;
       return (
        <div
         key={tab.noteId}
         className="flex min-w-0 shrink-0 items-center"
         style={{ maxInlineSize: active ? activeTabWidth : NOTE_TAB_WIDTH_PX }}
        >
         <Button
          type="button"
          size="toolbar"
          variant="tactileNav"
          className="min-w-0 flex-1"
          aria-current={active ? "page" : undefined}
          title={tab.title}
          onClick={() => noteTabsStore.actions.setActive(tab.noteId)}
         >
          {active ? <FileText data-icon="inline-start" /> : null}
          <span className="truncate">{tab.title}</span>
         </Button>
         {active ? (
          <Button
           type="button"
           size="icon-toolbar"
           variant="ghost"
           className="shrink-0"
           aria-label={t("closeCurrent")}
           title={t("closeCurrent")}
           disabled={focusLocked}
           onClick={() => noteTabsStore.actions.closeTab(tab.noteId)}
          >
           <X />
          </Button>
         ) : null}
        </div>
       );
      })}
      {switcher(
       <Button
        type="button"
        size="toolbar"
        variant="ghost"
        className="shrink-0"
        aria-label={t("quickSelect")}
        title={t("quickSelect")}
       >
        {hiddenCount > 0 ? `+${hiddenCount}` : <ChevronDown />}
       </Button>,
      )}
      <Button
       type="button"
       variant="ghost"
       size="icon-toolbar"
       className="shrink-0"
       onClick={onCreateNote}
       disabled={focusLocked}
       title={createLabel}
       aria-label={createLabel}
      >
       <Plus />
      </Button>
     </nav>
    </>
   ) : (
    <>
     <Button
      asChild={!focusLocked}
      disabled={focusLocked}
      variant="ghost"
      size="icon"
      className="shrink-0"
      aria-label={focusLocked ? t("focusBlocksLeave") : t("backToLibrary")}
     >
      {focusLocked ? (
       <ArrowLeft />
      ) : (
       <Link href="/notes">
        <ArrowLeft />
       </Link>
      )}
     </Button>
     <div className="min-w-0 flex-1">
      {switcher(
       <Button
        type="button"
        variant="ghost"
        size="touch"
        align="start"
        className="max-w-full min-w-0"
        title={title}
       >
        <Typography as="span" variant="bodySmall" weight="bold" clamp="one" className="min-w-0">
         {title}
        </Typography>
        <span className="sr-only">{t("quickSelect")}</span>
        <ChevronDown data-icon="inline-end" />
       </Button>,
      )}
     </div>
    </>
   )}
   <div ref={actionsRef} className="flex shrink-0 items-center gap-0.5 sm:gap-1" />
  </div>
 );
}

/** Open notes with their tab actions, then every other note. */
function NoteSwitcher({
 notes,
 selectedId,
 focusLocked,
 onSelectNote,
 onCreateNote,
 trigger,
}: {
 notes: SelectableNote[];
 selectedId: string;
 focusLocked: boolean;
 onSelectNote: (noteId: string) => void;
 onCreateNote: () => void;
 trigger: ReactNode;
}) {
 const t = useTranslations("Notes.tabs");
 const tabs = useSelector(noteTabsStore, (state) => state.tabs);
 const { closeTab, closeOthers, closeAll, reorderTabs } = noteTabsStore.actions;
 const selectedIndex = tabs.findIndex((tab) => tab.noteId === selectedId);
 const openIds = new Set(tabs.map((tab) => tab.noteId));
 const otherNotes = notes.filter((note) => !openIds.has(note.id));

 return (
  <DropdownMenu>
   <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
   <DropdownMenuContent align="start" width="lg">
    <DropdownMenuLabel>{t("openTabs")}</DropdownMenuLabel>
    <DropdownMenuRadioGroup value={selectedId} onValueChange={onSelectNote}>
     {tabs.map((tab) => (
      <DropdownMenuRadioItem key={tab.noteId} value={tab.noteId}>
       <span className="truncate">{tab.title}</span>
      </DropdownMenuRadioItem>
     ))}
    </DropdownMenuRadioGroup>
    <DropdownMenuSeparator />
    <DropdownMenuItem disabled={focusLocked} onSelect={onCreateNote}>
     <Plus />
     {t("openMore")}
    </DropdownMenuItem>
    {tabs.length > 1 ? (
     <>
      <DropdownMenuItem
       disabled={selectedIndex <= 0}
       onSelect={() => reorderTabs(selectedIndex, selectedIndex - 1)}
      >
       <ChevronLeft />
       {t("moveLeft")}
      </DropdownMenuItem>
      <DropdownMenuItem
       disabled={selectedIndex < 0 || selectedIndex >= tabs.length - 1}
       onSelect={() => reorderTabs(selectedIndex, selectedIndex + 1)}
      >
       <ChevronRight />
       {t("moveRight")}
      </DropdownMenuItem>
     </>
    ) : null}
    <DropdownMenuItem disabled={focusLocked} onSelect={() => closeTab(selectedId)}>
     <X />
     {t("closeCurrent")}
    </DropdownMenuItem>
    {tabs.length > 1 ? (
     <>
      <DropdownMenuItem inset disabled={focusLocked} onSelect={() => closeOthers(selectedId)}>
       {t("closeOthers")}
      </DropdownMenuItem>
      <DropdownMenuItem inset disabled={focusLocked} onSelect={closeAll}>
       {t("closeAll")}
      </DropdownMenuItem>
     </>
    ) : null}
    {otherNotes.length > 0 ? (
     <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>{t("otherNotes")}</DropdownMenuLabel>
      {otherNotes.map((note) => (
       <DropdownMenuItem key={note.id} onSelect={() => onSelectNote(note.id)}>
        <FileText />
        <span className="truncate">{note.title}</span>
       </DropdownMenuItem>
      ))}
     </>
    ) : null}
   </DropdownMenuContent>
  </DropdownMenu>
 );
}
