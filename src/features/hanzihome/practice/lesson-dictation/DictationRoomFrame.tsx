"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Headphones, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { cn } from "@/lib/utils";
import { appShellStore } from "@/stores/shell/app-shell-store";

/**
 * On phones dictation runs in a full-screen "room": the app shell, lesson tabs
 * and section header disappear so only the practice itself is on screen.
 * Wider screens keep the practice inline.
 */
export function DictationRoomFrame({
 title,
 progressLabel,
 summary,
 onEnter,
 onExit,
 children,
}: {
 title: string;
 progressLabel: string;
 /** Shown before the room opens, below its description. */
 summary?: ReactNode;
 onEnter: () => void;
 onExit: () => void;
 children: ReactNode;
}) {
 const t = useTranslations("Dictation.lesson");
 const [open, setOpen] = useState(false);
 const { setContentFullscreen } = appShellStore.actions;

 const viewport = useRoomViewport(open);

 useEffect(() => () => setContentFullscreen(false), [setContentFullscreen]);

 const enter = () => {
  setOpen(true);
  setContentFullscreen(true);
  onEnter();
 };
 const exit = () => {
  setOpen(false);
  setContentFullscreen(false);
  onExit();
 };

 return (
  <>
   {open ? null : (
    <Card variant="section" padding="md" className="grid gap-3 sm:hidden">
     <div className="grid gap-1">
      <Typography variant="label">{t("roomTitle")}</Typography>
      <Typography variant="bodySmall" tone="muted">
       {t("roomHelp")}
      </Typography>
      <Typography variant="caption" tone="muted">
       {progressLabel}
      </Typography>
     </div>
     {summary}
     <Button type="button" size="touch" variant="default" onClick={enter}>
      <Headphones data-icon="inline-start" aria-hidden="true" />
      {t("roomEnter")}
     </Button>
    </Card>
   )}
   <div
    role={open ? "dialog" : undefined}
    aria-modal={open ? true : undefined}
    aria-label={open ? t("roomTitle") : undefined}
    data-room={open ? "open" : undefined}
    style={open && viewport.height > 0 ? { top: viewport.top, height: viewport.height } : undefined}
    className={cn(
     "flex min-w-0 flex-col gap-3",
     open
      ? "fixed inset-x-0 top-0 h-dvh z-90 gap-0 overflow-y-auto overscroll-contain bg-background pt-[env(safe-area-inset-top)]"
      : "max-sm:hidden",
    )}
   >
    {open ? (
     <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-border-subtle bg-background px-3 py-2">
      <Button
       type="button"
       size="icon-toolbar"
       variant="ghost"
       aria-label={t("roomExit")}
       onClick={exit}
      >
       <X aria-hidden="true" />
      </Button>
      <div className="grid min-w-0 flex-1">
       <Typography variant="label" clamp="one">
        {title}
       </Typography>
       <Typography variant="caption" tone="muted" clamp="one">
        {progressLabel}
       </Typography>
      </div>
     </div>
    ) : null}
    <div
     className={cn(
      "flex min-w-0 flex-1 flex-col gap-3",
      open && "px-3 pt-3 pb-[env(safe-area-inset-bottom)]",
     )}
    >
     {children}
    </div>
   </div>
  </>
 );
}

type RoomViewport = { top: number; height: number };

const CLOSED_VIEWPORT: RoomViewport = { top: 0, height: 0 };

/**
 * Follows the visual viewport while the room is open, so the room (and its
 * bottom bar) shrinks to the space above the phone keyboard.
 */
function useRoomViewport(open: boolean): RoomViewport {
 const [viewport, setViewport] = useState(CLOSED_VIEWPORT);

 useEffect(() => {
  if (!open) return;
  const visual = window.visualViewport;
  const update = () =>
   setViewport({
    top: visual?.offsetTop ?? 0,
    height: visual?.height ?? window.innerHeight,
   });
  update();
  visual?.addEventListener("resize", update);
  visual?.addEventListener("scroll", update);
  return () => {
   visual?.removeEventListener("resize", update);
   visual?.removeEventListener("scroll", update);
   setViewport(CLOSED_VIEWPORT);
  };
 }, [open]);

 return viewport;
}
