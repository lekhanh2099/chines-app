"use client";

import { useEffect, useRef } from "react";
import {
 Bookmark,
 ClipboardPaste,
 Ellipsis,
 History,
 Link2,
 Play,
 RefreshCw,
 Volume2,
} from "lucide-react";
import { useTranslations } from "next-intl";

import {
 AppHeaderBreadcrumb,
 AppHeaderBreadcrumbItem,
 AppHeaderBreadcrumbLink,
 AppHeaderBreadcrumbPage,
 AppHeaderBreadcrumbSeparator,
} from "@/components/layout/header/app-header-breadcrumb";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { useRouter } from "@/i18n/navigation";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";

import type { PracticeMode } from "../model/practice-mode";
import { formatTimestampMs } from "../model/time-format";
import type { ShadowingProgress } from "../model/youtube-transcript.schemas";
import { useWideScreen } from "../hooks/useWideScreen";
import { PracticeModeSwitch } from "./PracticeModeSwitch";

const HEADER_OWNER_ID = "youtube-shadowing-session";

type ShadowingHeaderActions = {
 beforeModeChange: (nextMode: PracticeMode) => void;
 changeVideo: () => void;
 pasteScript: () => void;
 transcribeAgain: () => void;
 saveProgress: () => void;
 resumeProgress: () => void;
 openRecordings: () => void;
};

/**
 * Puts the open video in the app header: where it sits under the skills hub, its title and
 * channel, the practice mode switch, and the actions that are not part of one sentence.
 */
export function ShadowingHeaderContext({
 title,
 channelName,
 mode,
 canUseDictation,
 savedProgress,
 canSave,
 canTranscribeAgain,
 recordingCount,
 actions,
}: {
 title: string;
 channelName: string;
 mode: PracticeMode;
 canUseDictation: boolean;
 /** The saved position to offer going back to, when there is one and the player can seek. */
 savedProgress?: ShadowingProgress;
 canSave: boolean;
 canTranscribeAgain: boolean;
 recordingCount: number;
 actions: ShadowingHeaderActions;
}) {
 const t = useTranslations("YoutubeShadowing");
 const tShell = useTranslations("Shell");
 const router = useRouter();
 const resumeLabel = savedProgress
  ? t("progress.resume", {
     time: savedProgress.isTimed
      ? formatTimestampMs(savedProgress.positionMs)
      : String(savedProgress.sentenceIndex + 1),
    })
  : "";

 // The header renders this content later, so its buttons always reach the latest handlers.
 const actionsRef = useRef(actions);
 useEffect(() => {
  actionsRef.current = actions;
 });

 const isWideScreen = useWideScreen();
 useEffect(() => {
  const content = (
   <>
    <AppHeaderBreadcrumb
     aria-label={t("workspace.breadcrumbAria")}
     className="min-w-40 flex-1 basis-0"
    >
     <AppHeaderBreadcrumbItem className="hidden shrink-0 sm:inline-flex">
      <AppHeaderBreadcrumbLink href="/skills" className="shrink-0">
       {tShell("navigation.items.skillsHub")}
      </AppHeaderBreadcrumbLink>
     </AppHeaderBreadcrumbItem>
     <AppHeaderBreadcrumbSeparator className="hidden sm:inline-flex" />
     <AppHeaderBreadcrumbItem className="min-w-0">
      <AppHeaderBreadcrumbPage title={title} className="max-w-none min-w-0">
       <span lang="zh-CN">{title}</span>
      </AppHeaderBreadcrumbPage>
     </AppHeaderBreadcrumbItem>
     {channelName ? (
      <AppHeaderBreadcrumbItem className="hidden max-w-40 shrink lg:inline-flex">
       <Typography as="span" variant="bodySmall" tone="muted" clamp="one">
        {channelName}
       </Typography>
      </AppHeaderBreadcrumbItem>
     ) : null}
    </AppHeaderBreadcrumb>

    <div className="hidden shrink-0 lg:block">
     <PracticeModeSwitch
      value={mode}
      canUseDictation={canUseDictation}
      showUpcoming={isWideScreen}
      onBeforeChange={(nextMode) => actionsRef.current.beforeModeChange(nextMode)}
     />
    </div>

    <DropdownMenu>
     <DropdownMenuTrigger asChild>
      <Button
       type="button"
       variant="ghost"
       size="icon-toolbar"
       aria-label={t("workspace.moreActions")}
       title={t("workspace.moreActions")}
      >
       <Ellipsis aria-hidden="true" />
      </Button>
     </DropdownMenuTrigger>
     <DropdownMenuContent align="end" width="md">
      {resumeLabel ? (
       <DropdownMenuItem onSelect={() => actionsRef.current.resumeProgress()}>
        <Play aria-hidden="true" />
        {resumeLabel}
       </DropdownMenuItem>
      ) : null}
      {canSave ? (
       <DropdownMenuItem onSelect={() => actionsRef.current.saveProgress()}>
        <Bookmark aria-hidden="true" />
        {t("progress.save")}
       </DropdownMenuItem>
      ) : null}
      {recordingCount > 0 ? (
       <DropdownMenuItem onSelect={() => actionsRef.current.openRecordings()}>
        <Volume2 aria-hidden="true" />
        {t("controls.recordingsButton", { count: recordingCount })}
       </DropdownMenuItem>
      ) : null}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => actionsRef.current.pasteScript()}>
       <ClipboardPaste aria-hidden="true" />
       {t("script.pasteAnother")}
      </DropdownMenuItem>
      {canTranscribeAgain ? (
       <DropdownMenuItem onSelect={() => actionsRef.current.transcribeAgain()}>
        <RefreshCw aria-hidden="true" />
        {t("workspace.transcribeAgain")}
       </DropdownMenuItem>
      ) : null}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => actionsRef.current.changeVideo()}>
       <Link2 aria-hidden="true" />
       {t("controls.changeVideo")}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => router.push("/shadowing")}>
       <History aria-hidden="true" />
       {t("progress.title")}
      </DropdownMenuItem>
     </DropdownMenuContent>
    </DropdownMenu>
   </>
  );
  headerToolbarStore.actions.setOwnedContent(HEADER_OWNER_ID, content);
 }, [
  canSave,
  canTranscribeAgain,
  canUseDictation,
  channelName,
  isWideScreen,
  mode,
  recordingCount,
  resumeLabel,
  router,
  t,
  tShell,
  title,
 ]);

 useEffect(
  () => () => {
   headerToolbarStore.actions.clearOwnedContent(HEADER_OWNER_ID);
  },
  [],
 );

 return null;
}
