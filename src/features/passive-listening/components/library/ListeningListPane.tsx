"use client";

import { useCallback, useEffect, useRef } from "react";
import { Bookmark, ListMusic } from "lucide-react";
import { useTranslations } from "next-intl";

import { scrollAppContentToElement } from "@/components/layout/scroll/app-scroll";
import { EmptyState } from "@/components/patterns/empty-state";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";

import {
 countTrackKinds,
 listeningListKindSchema,
 tracksOfKind,
 type ListeningList,
} from "../../model/listening-lists";
import type { ListeningQueue } from "../../model/listening-queue";
import type { ListeningTrack, ListeningTrackKind } from "../../model/listening-track.schemas";
import { listeningPlayer } from "../../runtime/listening-player";
import { ListeningKindChips } from "./ListeningKindChips";
import { ListeningListHero, type PlaylistHeroActions } from "./ListeningListHero";
import { ListeningTrackRow } from "./ListeningTrackRow";
import type { PlaylistCommands } from "./usePlaylistCommands";

const listKind = listeningListKindSchema.enum;

function hasSameTracks(left: readonly ListeningTrack[], right: readonly ListeningTrack[]) {
 return left.length === right.length && left.every((track, index) => track.id === right[index]?.id);
}

/** The open list. Everything on it plays the recordings that are on the page, in that order. */
export function ListeningListPane({
 list,
 kind,
 onKindChange,
 markedIds,
 isMarkedOnly,
 onMarkedOnlyChange,
 exercises,
 queue,
 isPlaying,
 commands,
 own,
 onSavedCopy,
 revealsPlaying,
 onRevealed,
}: {
 list: ListeningList;
 kind?: ListeningTrackKind;
 onKindChange: (kind?: ListeningTrackKind) => void;
 /** The tracks of the lessons that the learner marked. */
 markedIds?: ReadonlySet<string>;
 isMarkedOnly: boolean;
 onMarkedOnlyChange: (isMarkedOnly: boolean) => void;
 exercises?: { isIncluded: boolean; setIncluded: (isIncluded: boolean) => void };
 queue?: ListeningQueue;
 isPlaying: boolean;
 commands: PlaylistCommands;
 /** Only for a playlist of the learner. */
 own?: PlaylistHeroActions;
 onSavedCopy: (playlistId: string) => void;
 /** The learner asked where the playing recording is. */
 revealsPlaying: boolean;
 onRevealed: () => void;
}) {
 const t = useTranslations("PassiveListening");
 const rowsRef = useRef<HTMLOListElement>(null);

 const isOwn = list.kind === listKind.playlist;
 const isMarked = list.kind === listKind.marked;
 const markedTracks =
  isOwn || isMarked ? [] : list.tracks.filter((track) => markedIds?.has(track.id));
 // Without marked lessons the filter for them is gone as well.
 const showsMarked = isMarkedOnly && markedTracks.length > 0;
 const offeredTracks = showsMarked ? markedTracks : list.tracks;
 const kinds = isOwn ? [] : countTrackKinds(offeredTracks);
 // Without exercises the filter for them is gone as well.
 const activeKind = kinds.find((entry) => entry.kind === kind)?.kind;
 const tracks = activeKind ? tracksOfKind(offeredTracks, activeKind) : offeredTracks;
 // The queue follows an edited playlist by itself, apart from a removed track that still plays.
 const isInQueue =
  queue !== undefined && queue.listId === list.id && (isOwn || hasSameTracks(queue.tracks, tracks));

 const play = (options: { startId?: string; shuffle?: boolean }) =>
  listeningPlayer.playList({ listId: list.id, listTitle: list.title, tracks, ...options });
 const currentId = queue?.currentId;
 // The rows are memoized, so they get one handler that always knows the list on the page.
 const playTrackRef = useRef((_track: ListeningTrack) => {});
 useEffect(() => {
  playTrackRef.current = (track) => {
   if (track.id === currentId) listeningPlayer.toggle();
   else play({ startId: track.id });
  };
 });
 const playTrack = useCallback((track: ListeningTrack) => playTrackRef.current(track), []);

 useEffect(() => {
  if (!revealsPlaying) return;
  const row = rowsRef.current?.querySelector<HTMLElement>("[data-current=true]") ?? null;
  scrollAppContentToElement(row, { block: "center" });
  onRevealed();
 }, [onRevealed, revealsPlaying]);

 return (
  <section
   aria-label={list.title}
   className="@container min-w-0 flex-1 overflow-x-clip scrollbar-soft lg:min-h-0 lg:overflow-y-auto"
  >
   <div className="grid min-w-0 pt-4 pb-6 lg:pt-5.5">
    <div className="grid min-w-0 px-3 pb-3.5 sm:px-4 sm:pb-5 lg:px-6">
     <ListeningListHero
      list={list}
      tracks={tracks}
      isInQueue={isInQueue}
      isPlaying={isPlaying}
      onPlay={() => (isInQueue ? listeningPlayer.toggle() : play({ shuffle: false }))}
      onShuffle={() => play({ shuffle: true })}
      onSaveAsPlaylist={() => {
       const title = [
        list.title,
        ...(activeKind ? [t(`kinds.${activeKind}`)] : []),
        ...(showsMarked ? [t("list.markedOnly")] : []),
       ].join(" · ");
       onSavedCopy(
        commands.saveCopy(
         title,
         tracks.map((track) => track.id),
        ),
       );
      }}
      own={own}
     />
    </div>
    {isOwn ? null : (
     <ListeningKindChips
      kinds={kinds}
      activeKind={activeKind}
      onKindChange={onKindChange}
      marked={
       markedTracks.length > 0
        ? { count: markedTracks.length, isOnly: showsMarked, setOnly: onMarkedOnlyChange }
        : undefined
      }
      exercises={exercises}
     />
    )}
    {tracks.length > 0 ? (
     <ol
      ref={rowsRef}
      aria-label={t("list.tracksAria", { list: list.title })}
      className="grid min-w-0 px-3 sm:px-4 lg:px-6"
     >
      {tracks.map((track, index) => (
       <ListeningTrackRow
        key={track.id}
        track={track}
        number={index + 1}
        showBook={list.kind !== listKind.book && list.kind !== listKind.vocab}
        isCurrent={track.id === currentId}
        isPlaying={track.id === currentId && isPlaying}
        onPlay={playTrack}
        commands={commands}
        playlistId={isOwn ? list.id : undefined}
        previousId={isOwn ? tracks[index - 1]?.id : undefined}
        nextId={isOwn ? tracks[index + 1]?.id : undefined}
       />
      ))}
     </ol>
    ) : list.isPending ? (
     <AppLoading />
    ) : isMarked ? (
     <EmptyState
      icon={<Bookmark aria-hidden="true" />}
      title={t("list.noMarkedTitle")}
      description={t("list.noMarkedDescription")}
     />
    ) : (
     <EmptyState
      icon={<ListMusic aria-hidden="true" />}
      title={t("list.emptyTitle")}
      description={t("list.emptyDescription")}
      actions={
       own && !own.isEditing ? (
        <Button variant="outline" size="touch" onClick={own.edit}>
         <Typography as="span" variant="label" tone="inherit" weight="semibold">
          {t("list.pickTracks")}
         </Typography>
        </Button>
       ) : undefined
      }
     />
    )}
   </div>
  </section>
 );
}
