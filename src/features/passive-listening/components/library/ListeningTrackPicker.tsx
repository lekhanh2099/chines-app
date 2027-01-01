"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { SidePanelFrame, SidePanelSheet } from "@/components/layout/workspace/side-panel";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { useDesktopLayout } from "@/hooks/useDesktopLayout";

import { listeningPlaylistList, visibleTracks } from "../../model/listening-lists";
import { listeningBookKindSchema, type ListeningBook } from "../../model/listening-track.schemas";
import { useListDuration } from "./listening-time";
import { ListeningTrackChecklist } from "./ListeningTrackChecklist";
import { PlaylistNameField } from "./PlaylistNameField";
import type { EditablePlaylist, PlaylistCommands } from "./usePlaylistCommands";

/**
 * "Chọn bài" of a playlist: in the place of the playlist panel on a computer, in a sheet on a phone.
 * The sheet covers the page, so there it also has the name field.
 */
export function ListeningTrackPicker({
 books,
 playlist,
 commands,
 includeExercises,
 markedIds,
 isOpen,
 onDone,
}: {
 books: readonly ListeningBook[];
 playlist: EditablePlaylist;
 commands: PlaylistCommands;
 includeExercises: boolean;
 markedIds?: ReadonlySet<string>;
 isOpen: boolean;
 onDone: () => void;
}) {
 const t = useTranslations("PassiveListening");
 const isDesktop = useDesktopLayout();
 const formatDuration = useListDuration();

 const { tracks } = listeningPlaylistList(playlist, books);
 const offeredCount = visibleTracks(
  books.flatMap((book) => (book.kind === listeningBookKindSchema.enum.book ? book.tracks : [])),
  includeExercises,
 ).length;
 const removeWithUndo = (trackIds: readonly string[]) =>
  commands.removeTracks(playlist.id, trackIds, t("picker.cleared", { count: trackIds.length }));
 const checklist = (
  <ListeningTrackChecklist
   books={books}
   selectedIds={new Set(tracks.map((track) => track.id))}
   includeExercises={includeExercises}
   markedIds={markedIds}
   onCheckedChange={(trackIds, checked) => {
    if (checked) commands.addTracks(playlist, trackIds);
    // The tick itself brings a single track back.
    else if (trackIds.length === 1) commands.removeTracks(playlist.id, trackIds);
    else removeWithUndo(trackIds);
   }}
  />
 );
 const footer = (
  // Two rows in the panel; one row in the sheet, so a phone shows more recordings.
  <div className="grid min-w-0 flex-1 gap-2 in-data-[slot=side-panel-sheet]:grid-cols-[minmax(0,1fr)_auto] in-data-[slot=side-panel-sheet]:gap-3">
   <div className="flex min-h-8 min-w-0 items-center justify-between gap-1">
    <Typography as="p" variant="caption" tone="secondary" weight="medium" className="tabular-nums">
     {tracks.length > 0
      ? t("picker.selectedSummary", { count: tracks.length, duration: formatDuration(tracks) })
      : t("picker.selected", { count: 0 })}
    </Typography>
    {tracks.length > 0 ? (
     <Button
      variant="ghost"
      size="inline"
      className="min-h-9 shrink-0 in-data-[slot=side-panel-sheet]:min-h-11"
      onClick={() => removeWithUndo(tracks.map((track) => track.id))}
     >
      <Typography as="span" variant="caption" tone="inherit">
       {t("picker.clear")}
      </Typography>
     </Button>
    ) : null}
   </div>
   <Button size="touch" onClick={onDone}>
    <Check data-icon="inline-start" aria-hidden="true" />
    <Typography as="span" variant="label" tone="inherit" weight="semibold">
     {t("picker.done")}
    </Typography>
   </Button>
  </div>
 );

 if (isDesktop) {
  return isOpen ? (
   <SidePanelFrame
    label={t("picker.title")}
    count={t("list.count", { count: offeredCount })}
    closeLabel={t("picker.close")}
    isMini={false}
    onMiniChange={onDone}
    mini={null}
    ownsScroll={false}
    className="flex w-65"
    footer={footer}
   >
    {checklist}
   </SidePanelFrame>
  ) : null;
 }
 return (
  <SidePanelSheet
   open={isOpen}
   onOpenChange={(open) => {
    if (!open) onDone();
   }}
   label={t("picker.title")}
   count={t("list.count", { count: offeredCount })}
   ownsScroll={false}
   footer={footer}
  >
   <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 px-1">
    <PlaylistNameField
     name={playlist.name}
     onRename={(name) => commands.rename(playlist, name)}
     className="shrink-0"
    />
    {checklist}
   </div>
  </SidePanelSheet>
 );
}
