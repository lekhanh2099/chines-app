"use client";

import { useState, type ReactNode } from "react";
import { AudioLines, ListMusic, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import {
 SidePanel,
 SidePanelCount,
 SidePanelGroup,
 SidePanelMiniDivider,
 SidePanelMiniItem,
 SidePanelRow,
 SidePanelSheet,
 SidePanelTrigger,
} from "@/components/layout/workspace/side-panel";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";

import { listeningListKindSchema, type ListeningList } from "../../model/listening-lists";
import { ListeningCoverTile } from "../ListeningCoverTile";

const listKind = listeningListKindSchema.enum;
/** The marked lessons stand right below all recordings, without a heading of their own. */
const groupOf = (kind: ListeningList["kind"]) => (kind === listKind.marked ? listKind.all : kind);
const groupKinds = listeningListKindSchema.exclude(["marked"]).options;

type PlaylistChoiceProps = {
 lists: readonly ListeningList[];
 openListId: string;
 /** The list in the queue, whether or not it is the open one. */
 playingListId?: string;
 onOpen: (listId: string) => void;
 onCreate: () => void;
};

/** A cover is wider than the place that a row has for its icon, so it stands with the name. */
function RowLabel({
 isOpen,
 text,
 children,
}: {
 isOpen: boolean;
 text: string;
 children: ReactNode;
}) {
 return (
  <span className="flex min-w-0 items-center gap-2.5">
   {children}
   <Typography
    as="span"
    variant="bodySmall"
    tone="inherit"
    weight={isOpen ? "semibold" : "normal"}
    clamp="one"
   >
    {text}
   </Typography>
  </span>
 );
}

function PlaylistRows({ lists, openListId, playingListId, onOpen, onCreate }: PlaylistChoiceProps) {
 const t = useTranslations("PassiveListening.panel");
 const groupLabels = {
  all: undefined,
  book: t("books"),
  playlist: t("mine"),
  vocab: t("vocab"),
 };

 return groupKinds.map((kind) => {
  const isMine = kind === listKind.playlist;
  const listsOfKind = lists.filter((list) => groupOf(list.kind) === kind);
  return (
   <SidePanelGroup
    key={kind}
    label={groupLabels[kind]}
    action={
     isMine ? (
      <Button
       variant="ghost"
       size="icon-toolbar"
       className="shrink-0 in-data-[slot=side-panel-sheet]:size-11"
       aria-label={t("create")}
       title={t("create")}
       onClick={onCreate}
      >
       <Plus aria-hidden="true" />
      </Button>
     ) : undefined
    }
   >
    {listsOfKind.map((list) => (
     <SidePanelRow
      key={list.id}
      active={list.id === openListId}
      aria-current={list.id === openListId ? "true" : undefined}
      title={list.title}
      className="h-10"
      trailing={
       <>
        {list.id === playingListId ? (
         <>
          <AudioLines aria-hidden="true" className="text-primary" />
          <span className="sr-only">{t("playing")}</span>
         </>
        ) : null}
        {list.isPending ? null : <SidePanelCount>{list.tracks.length}</SidePanelCount>}
       </>
      }
      onClick={() => onOpen(list.id)}
     >
      <RowLabel isOpen={list.id === openListId} text={list.shortTitle ?? list.title}>
       <ListeningCoverTile covers={list.covers} className="w-6.5 rounded-sm" />
      </RowLabel>
     </SidePanelRow>
    ))}
    {isMine && listsOfKind.length === 0 ? (
     <SidePanelRow className="h-10" onClick={onCreate}>
      <RowLabel isOpen={false} text={t("create")}>
       <span className="flex w-6.5 shrink-0 justify-center">
        <Plus aria-hidden="true" />
       </span>
      </RowLabel>
     </SidePanelRow>
    ) : null}
   </SidePanelGroup>
  );
 });
}

function PlaylistMiniItems({
 lists,
 openListId,
 playingListId,
 onOpen,
 onCreate,
}: PlaylistChoiceProps) {
 const t = useTranslations("PassiveListening.panel");

 return (
  <>
   {lists.map((list, index) => (
    <div key={list.id} className="grid justify-items-center gap-1">
     {index > 0 && groupOf(list.kind) !== groupOf(lists[index - 1]?.kind ?? list.kind) ? (
      <SidePanelMiniDivider />
     ) : null}
     <SidePanelMiniItem
      label={list.id === playingListId ? `${list.title} · ${t("playing")}` : list.title}
      active={list.id === openListId}
      aria-current={list.id === openListId ? "true" : undefined}
      onClick={() => onOpen(list.id)}
     >
      <span className="relative">
       <ListeningCoverTile covers={list.covers} className="w-6.5 rounded-sm" />
       {list.id === playingListId ? (
        <span className="absolute -top-1 -right-1 size-2.5 rounded-full border border-surface bg-primary" />
       ) : null}
      </span>
     </SidePanelMiniItem>
    </div>
   ))}
   <SidePanelMiniDivider />
   <SidePanelMiniItem label={t("create")} onClick={onCreate}>
    <Plus />
   </SidePanelMiniItem>
  </>
 );
}

/**
 * Every list to choose from: beside the page on a computer, and behind one button that names the
 * open list on a phone.
 */
export function ListeningPlaylistPanel({
 openList,
 isReplaced,
 ...choice
}: Omit<PlaylistChoiceProps, "openListId"> & {
 openList: ListeningList;
 /** On a computer the track picker takes the place of the panel. */
 isReplaced: boolean;
}) {
 const t = useTranslations("PassiveListening.panel");
 const [isSheetOpen, setIsSheetOpen] = useState(false);

 return (
  <>
   {isReplaced ? null : (
    <SidePanel
     panelId="listening-playlists"
     label={t("title")}
     activeKey={openList.id}
     className="hidden lg:flex"
     mini={<PlaylistMiniItems {...choice} openListId={openList.id} />}
    >
     <PlaylistRows {...choice} openListId={openList.id} />
    </SidePanel>
   )}

   <div className="flex min-w-0 gap-2 px-3 pt-3 sm:px-4 lg:hidden">
    <SidePanelTrigger
     label={t("pick")}
     icon={<ListMusic aria-hidden="true" />}
     meta={openList.isPending ? undefined : t("trackCount", { count: openList.tracks.length })}
     className="flex-1"
     onClick={() => setIsSheetOpen(true)}
    >
     <Typography as="span" variant="label" weight="semibold">
      {openList.title}
     </Typography>
    </SidePanelTrigger>
    <Button
     variant="outline"
     size="icon"
     aria-label={t("create")}
     title={t("create")}
     onClick={choice.onCreate}
    >
     <Plus aria-hidden="true" />
    </Button>
   </div>
   <SidePanelSheet
    open={isSheetOpen}
    onOpenChange={setIsSheetOpen}
    label={t("title")}
    activeKey={openList.id}
    fitContent
   >
    <PlaylistRows
     {...choice}
     openListId={openList.id}
     onOpen={(listId) => {
      setIsSheetOpen(false);
      choice.onOpen(listId);
     }}
     onCreate={() => {
      setIsSheetOpen(false);
      choice.onCreate();
     }}
    />
   </SidePanelSheet>
  </>
 );
}
