"use client";

import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import {
 Activity,
 useCallback,
 useEffect,
 useLayoutEffect,
 useMemo,
 useState,
 useSyncExternalStore,
} from "react";

import { useClientSession } from "@/components/providers/QueryProvider";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { useAddressQuery } from "@/hooks/useAddressQuery";
import { useDesktopLayout } from "@/hooks/useDesktopLayout";

import { ListeningDock } from "./components/player/ListeningDock";
import { ListeningTextPane } from "./components/text/ListeningTextPane";
import { ListeningListPane } from "./components/library/ListeningListPane";
import { ListeningPlaylistPanel } from "./components/library/ListeningPlaylistPanel";
import { ListeningTrackPicker } from "./components/library/ListeningTrackPicker";
import { useListeningShortcuts } from "./components/library/useListeningShortcuts";
import {
 usePlaylistCommands,
 type EditablePlaylist,
} from "./components/library/usePlaylistCommands";
import {
 ALL_TRACKS_LIST_ID,
 LISTENING_LIST_PARAM,
 LISTENING_TEXT_PARAM,
 buildListeningLists,
 listeningListKindSchema,
 listeningPlaylistList,
 markedTrackIds,
} from "./model/listening-lists";
import type { ListeningPlaylist } from "./model/listening-playlist.schemas";
import { currentTrack } from "./model/listening-queue";
import {
 listeningTrackKindSchema,
 type ListeningBook,
 type ListeningTrackKind,
} from "./model/listening-track.schemas";
import { listeningLibraryStore } from "./runtime/listening-library-store";
import { listeningPlayer } from "./runtime/listening-player";
import { listeningPlayerStore, listeningStatusSchema } from "./runtime/listening-player-store";

type ListFilter = { listId: string; kind?: ListeningTrackKind; isMarkedOnly?: boolean };

const neverChanges = () => () => {};
const noPlaylists: readonly ListeningPlaylist[] = [];
const noMarkedLessons: readonly string[] = [];

/** Says in the address what the page shows, without asking the server for the page again. */
function changeAddress(change: (params: URLSearchParams) => void) {
 const url = new URL(window.location.href);
 change(url.searchParams);
 window.history.replaceState(null, "", url);
}

function openText() {
 changeAddress((params) => params.set(LISTENING_TEXT_PARAM, "1"));
}

function closeText() {
 changeAddress((params) => params.delete(LISTENING_TEXT_PARAM));
}

function openList(listId: string) {
 changeAddress((params) => params.set(LISTENING_LIST_PARAM, listId));
}

/** What plays and what is stored, or nothing of it while the page repeats the server's HTML. */
function useListeningState() {
 const isInBrowser = useSyncExternalStore(
  neverChanges,
  () => true,
  () => false,
 );
 const queue = useSelector(listeningPlayerStore, (state) => state.queue);
 const status = useSelector(listeningPlayerStore, (state) => state.status);
 const { playlists, includeExercises } = useSelector(listeningLibraryStore);
 const { state: learningState, isLoading } = useLearningState();
 return {
  queue: isInBrowser ? queue : undefined,
  isPlaying: isInBrowser && status !== listeningStatusSchema.enum.paused,
  playlists: isInBrowser ? playlists : noPlaylists,
  includeExercises: isInBrowser && includeExercises,
  markedLessonIds:
   isInBrowser && !isLoading ? (learningState.bookmarks.lessons ?? noMarkedLessons) : undefined,
 };
}

/**
 * The page "Nghe thụ động": every recording of the textbooks as lists to play while doing something
 * else. The behaviour is written down in `docs/architecture/passive-listening.md`.
 */
export function PassiveListeningWorkspace({ books }: { books: readonly ListeningBook[] }) {
 const t = useTranslations("PassiveListening");
 const { userId } = useClientSession();
 const query = useAddressQuery();
 const isDesktop = useDesktopLayout();
 const { queue, isPlaying, playlists, includeExercises, markedLessonIds } = useListeningState();
 const commands = usePlaylistCommands(books);
 // Without a list in the address the page shows the one that plays, also after the player was closed.
 const [lastQueueListId, setLastQueueListId] = useState(ALL_TRACKS_LIST_ID);
 // A new playlist is only here until its first track or its first own name.
 const [draft, setDraft] = useState<EditablePlaylist>();
 const [editedId, setEditedId] = useState<string>();
 const [filter, setFilter] = useState<ListFilter>();
 const [revealedListId, setRevealedListId] = useState<string>();
 const forgetReveal = useCallback(() => setRevealedListId(undefined), []);

 useLayoutEffect(() => {
  if (userId === null) return;
  listeningPlayer.open(userId);
  listeningLibraryStore.actions.open(userId);
 }, [userId]);
 const shortcutArea = useListeningShortcuts(queue !== undefined);

 const markedIds = useMemo(
  () => markedLessonIds && markedTrackIds(books, markedLessonIds),
  [books, markedLessonIds],
 );
 const lists = useMemo(
  () =>
   buildListeningLists({
    books,
    playlists,
    includeExercises,
    markedIds,
    titles: { all: t("panel.all"), marked: t("panel.marked") },
   }),
  [books, includeExercises, markedIds, playlists, t],
 );
 const address = new URLSearchParams(query);
 const addressId = address.get(LISTENING_LIST_PARAM) ?? lastQueueListId;
 if (queue && queue.listId !== lastQueueListId) setLastQueueListId(queue.listId);
 if (draft?.id === addressId) setDraft(undefined);

 const openId = draft?.id ?? addressId;
 const playlist = playlists.find(({ id }) => id === openId) ?? draft;
 const list =
  lists.find(({ id }) => id === openId) ??
  (playlist ? listeningPlaylistList(playlist, books) : lists[0]);
 const isEditing = playlist !== undefined && playlist.id === editedId;
 // A phone has the text in its big player.
 const textTrack =
  isDesktop && queue && address.has(LISTENING_TEXT_PARAM) ? currentTrack(queue) : undefined;

 const storedDraftId = playlist === draft ? undefined : draft?.id;
 useEffect(() => {
  if (storedDraftId !== undefined) openList(storedDraftId);
 }, [storedDraftId]);

 const showList = (listId: string) => {
  setDraft(undefined);
  setEditedId(undefined);
  closeText();
  openList(listId);
 };
 const createPlaylist = () => {
  closeText();
  const newPlaylist = commands.createDraft();
  setDraft(newPlaylist);
  setEditedId(newPlaylist.id);
 };
 const finishEditing = () => {
  setEditedId(undefined);
  // Nothing was picked and nothing was named: the page is back where it was before "+".
  if (playlist === draft) setDraft(undefined);
 };
 const showPlaying = () => {
  if (!queue) return;
  closeText();
  const listId = lists.some(({ id }) => id === queue.listId) ? queue.listId : ALL_TRACKS_LIST_ID;
  if (listId !== list.id) showList(listId);
  setFilter(undefined);
  setRevealedListId(listId);
 };

 const listFilter = filter?.listId === list.id ? filter : { listId: list.id };
 const offersExercises = books.some((book) =>
  book.tracks.some(
   (track) =>
    track.kind === listeningTrackKindSchema.enum.exercise &&
    (book.id === list.id ||
     list.kind === listeningListKindSchema.enum.all ||
     (list.kind === listeningListKindSchema.enum.marked && markedIds?.has(track.id))),
  ),
 );

 return (
  <div
   {...shortcutArea}
   className="flex min-h-full min-w-0 flex-col lg:h-full lg:min-h-0 lg:overflow-hidden"
  >
   <div className="flex min-w-0 flex-1 flex-col lg:min-h-0 lg:flex-row">
    <ListeningPlaylistPanel
     lists={lists}
     openList={list}
     playingListId={queue?.listId}
     isReplaced={isEditing}
     onOpen={showList}
     onCreate={createPlaylist}
    />
    {playlist ? (
     <ListeningTrackPicker
      books={books}
      playlist={playlist}
      commands={commands}
      includeExercises={includeExercises}
      markedIds={markedIds}
      isOpen={isEditing}
      onDone={finishEditing}
     />
    ) : null}
    {textTrack ? <ListeningTextPane track={textTrack} onClose={closeText} /> : null}
    {/* Kept meanwhile, so that it comes back where the learner had scrolled to. */}
    <Activity mode={textTrack ? "hidden" : "visible"}>
     <ListeningListPane
      key={list.id}
      list={list}
      kind={listFilter.kind}
      onKindChange={(kind) => setFilter({ ...listFilter, kind })}
      markedIds={markedIds}
      isMarkedOnly={listFilter.isMarkedOnly ?? false}
      onMarkedOnlyChange={(isMarkedOnly) => setFilter({ ...listFilter, isMarkedOnly })}
      exercises={
       offersExercises
        ? {
           isIncluded: includeExercises,
           setIncluded: listeningLibraryStore.actions.setIncludeExercises,
          }
        : undefined
      }
      queue={queue}
      isPlaying={isPlaying}
      commands={commands}
      own={
       playlist && {
        isEditing,
        isNew: playlist === draft,
        rename: (name) => commands.rename(playlist, name),
        edit: () => setEditedId(playlist.id),
        remove: () => {
         commands.deletePlaylist(playlist, () => showList(playlist.id));
         showList(ALL_TRACKS_LIST_ID);
        },
       }
      }
      onSavedCopy={(playlistId) => {
       showList(playlistId);
       setEditedId(playlistId);
      }}
      revealsPlaying={revealedListId === list.id}
      onRevealed={forgetReveal}
     />
    </Activity>
   </div>
   {queue ? (
    <div className="hidden shrink-0 px-4 pt-2 pb-3.5 lg:block">
     <ListeningDock
      onShowPlaying={showPlaying}
      showsText={textTrack !== undefined}
      onToggleText={textTrack ? closeText : openText}
     />
    </div>
   ) : null}
  </div>
 );
}
