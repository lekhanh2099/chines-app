"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Check, ChevronUp, Headphones, Maximize2, Minus, Volume2, X } from "lucide-react";
import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import {
 Dialog,
 DialogBody,
 DialogContent,
 DialogHeader,
 DialogTitle,
 DialogTrigger,
} from "@/components/ui/overlays/dialog";
import { splitTrailingTranslation } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { usePhoneBars } from "@/hooks/usePhoneBars";
import { cn } from "@/lib/utils";
import { playerBarStore } from "@/stores/shell/player-bar-store";
import type { LessonListeningBar } from "./LessonAudioPlayer";

type ListeningSources = ComponentProps<typeof LessonListeningBar>["sources"];
type RecordingControls = {
 play: ReactNode;
 rewind: ReactNode;
 forward: ReactNode;
 seek: ReactNode;
 speed: ReactNode;
 error: ReactNode;
 elapsed: string;
 total: string;
 progressRatio: number;
};

const DRAG_THRESHOLD = 6;

function SourcePicker({
 sources,
 current,
 onSelectSource,
 recording,
}: {
 sources: ListeningSources;
 onSelectSource: ComponentProps<typeof LessonListeningBar>["onSelectSource"];
 current: ListeningSources[number];
 recording?: RecordingControls;
}) {
 const t = useTranslations("BusinessChinese.audio");
 const actions = useTranslations("Common.actions");
 const [open, setOpen] = useState(false);
 const [phone, setPhone] = useState(false);
 useEffect(() => {
  const query = window.matchMedia("(min-width: 40rem)");
  const update = () => setPhone(!query.matches);
  update();
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
 }, []);

 const choices = (
  <div className="grid min-w-0 gap-1">
   {sources.map((source) => {
    const selected = source.id === current.id;
    const Icon = source.audio ? Headphones : Volume2;
    return (
     <Button
      key={source.id}
      size="menu"
      variant={selected ? "menuActive" : "menu"}
      align="start"
      wrap="normal"
      aria-pressed={selected}
      title={source.label}
      onClick={() => {
       setOpen(false);
       if (!selected) onSelectSource(source.id);
      }}
     >
      <Icon className="size-5 shrink-0" />
      <span className="grid min-w-0 flex-1">
       <Typography as="span" variant="label">
        {splitTrailingTranslation(source.label).translation || source.label}
       </Typography>
       <Typography as="span" variant="caption" tone="secondary">
        {source.audio ? t("recordingSource") : t("readAloudSource")}
       </Typography>
      </span>
      {selected ? <Check className="size-4 shrink-0" /> : null}
     </Button>
    );
   })}
  </div>
 );
 const SourceIcon = current.audio ? Headphones : Volume2;
 const hasMultipleAudioTracks = sources.filter((source) => Boolean(source.audio)).length > 1;
 const trigger = (
  <Button
   variant="ghost"
   size="touch"
   align="start"
   className="min-w-0 max-w-full"
   aria-label={t("tracksLabel")}
   title={hasMultipleAudioTracks ? `${current.label} (Shift+← / Shift+→)` : current.label}
  >
   <SourceIcon className="hidden size-5 shrink-0 text-primary sm:block" />
   <span className="grid min-w-0">
    <span className="flex min-w-0 items-center gap-1">
     <Typography as="span" variant="label" clamp="one">
      {splitTrailingTranslation(current.label).translation || current.label}
     </Typography>
     <ChevronUp className="size-3.5 shrink-0" />
    </span>
    <Typography
     as="span"
     variant="caption"
     tone="secondary"
     clamp="one"
     className={recording ? "hidden sm:block" : undefined}
    >
     {current.audio ? t("recordingSource") : t("readAloudSource")}
    </Typography>
    {recording ? (
     <Typography as="span" variant="caption" tone="secondary" className="tabular-nums sm:hidden">
      {recording.elapsed} / {recording.total}
     </Typography>
    ) : null}
   </span>
  </Button>
 );

 if (phone) {
  return (
   <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent
     placement="bottomSheet"
     className="h-auto"
     closeLabel={actions("close")}
     aria-describedby={undefined}
    >
     <DialogHeader>
      <DialogTitle>{t("listening")}</DialogTitle>
     </DialogHeader>
     <DialogBody>
      {choices}
      {recording && open ? (
       <div className="grid gap-1 border-t border-border-subtle px-2 py-3">
        {recording.seek}
        <div className="flex justify-between tabular-nums">
         <Typography variant="caption" tone="secondary">
          {recording.elapsed}
         </Typography>
         <Typography variant="caption" tone="secondary">
          {recording.total}
         </Typography>
        </div>
        <div className="relative flex items-center justify-center gap-4">
         {recording.rewind}
         {recording.play}
         {recording.forward}
         <div className="absolute right-0">{recording.speed}</div>
        </div>
        {recording.error}
       </div>
      ) : null}
     </DialogBody>
    </DialogContent>
   </Dialog>
  );
 }
 return (
  <BasePopover.Root open={open} onOpenChange={setOpen}>
   <BasePopover.Trigger render={trigger} />
   <BasePopover.Portal>
    <BasePopoverPositioner side="top" align="start" sideOffset={12} collisionPadding={8}>
     <BasePopoverPopup variant="moduleMenu" aria-label={t("listening")}>
      <div className="flex items-center justify-between pl-3">
       <Typography variant="cardTitle">{t("listening")}</Typography>
       <BasePopover.Close
        render={<Button size="icon-toolbar" variant="ghost" aria-label={actions("close")} />}
       >
        <X />
       </BasePopover.Close>
      </div>
      {choices}
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </BasePopover.Portal>
  </BasePopover.Root>
 );
}

export function LessonListeningDock({
 sources,
 current,
 onSelectSource,
 readAloudControls,
 sticky,
 mini: isMinimized,
 position,
 setPosition,
 onToggleSize,
 recording,
}: Omit<ComponentProps<typeof LessonListeningBar>, "activeSourceId"> & {
 current: ListeningSources[number];
 mini: boolean;
 position: { x: number; y: number };
 setPosition: (position: { x: number; y: number }) => void;
 onToggleSize: () => void;
 recording?: RecordingControls;
}) {
 const t = useTranslations("BusinessChinese.audio");
 const drag = useRef({ id: -1, x: 0, y: 0, left: 0, top: 0, moved: false });
 const toggleRef = useRef<HTMLButtonElement>(null);
 const hasPhoneBars = usePhoneBars();
 const isAppInFront = useSelector(playerBarStore, (state) => state.isAppInFront);
 // The bar of the app stands below. Playing here takes its place, so there is nothing to expand.
 const yieldsBar = hasPhoneBars && isAppInFront;
 const mini = isMinimized || yieldsBar;

 const toggleSize = () => {
  onToggleSize();
  window.requestAnimationFrame(() => toggleRef.current?.focus({ preventScroll: true }));
 };

 const resize = (
  <Button
   ref={toggleRef}
   size="icon-toolbar"
   variant="ghost"
   aria-label={mini ? t("expand") : t("minimize")}
   title={mini ? t("expand") : t("minimize")}
   onClick={toggleSize}
  >
   {mini ? <Maximize2 /> : <Minus />}
  </Button>
 );

 return (
  <div
   className={cn(
    "pointer-events-none z-20 flex items-end justify-center",
    sticky ? "absolute inset-2 sm:inset-4" : "relative min-h-16",
   )}
  >
   {mini ? (
    <div
     role="group"
     data-listening-mini=""
     aria-label={t("move")}
     className="pointer-events-auto absolute flex touch-none select-none items-center gap-1 rounded-full border border-border-default bg-surface-raised p-1.5 shadow-tactile-dock cursor-grab active:cursor-grabbing"
     style={{
      left: `${position.x * 100}%`,
      top: `${position.y * 100}%`,
      transform: `translate(${-position.x * 100}%, ${-position.y * 100}%)`,
     }}
     onPointerDown={(event) => {
      if (!event.isPrimary || event.button !== 0) return;
      const rect = event.currentTarget.getBoundingClientRect();
      drag.current = {
       id: event.pointerId,
       x: event.clientX,
       y: event.clientY,
       left: event.clientX - rect.left,
       top: event.clientY - rect.top,
       moved: false,
      };
      if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId);
     }}
     onPointerMove={(event) => {
      const start = drag.current;
      if (start.id !== event.pointerId) return;
      if (
       !start.moved &&
       Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_THRESHOLD
      )
       return;
      const player = event.currentTarget;
      const bounds = player.parentElement?.getBoundingClientRect();
      if (!bounds) return;
      start.moved = true;
      // Fractions of the available travel keep the player inside the panel on rotation.
      const width = Math.max(1, bounds.width - player.offsetWidth);
      const height = Math.max(1, bounds.height - player.offsetHeight);
      setPosition({
       x: Math.min(1, Math.max(0, (event.clientX - bounds.left - start.left) / width)),
       y: Math.min(1, Math.max(0, (event.clientY - bounds.top - start.top) / height)),
      });
     }}
     onLostPointerCapture={() => {
      drag.current.id = -1;
     }}
     onClickCapture={(event) => {
      if (drag.current.moved && event.detail > 0) {
       event.preventDefault();
       event.stopPropagation();
      }
     }}
     onKeyDown={(event) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "ArrowLeft") setPosition({ ...position, x: 0 });
      if (event.key === "ArrowRight") setPosition({ ...position, x: 1 });
      if (event.key === "ArrowUp") setPosition({ ...position, y: 0 });
      if (event.key === "ArrowDown") setPosition({ ...position, y: 1 });
     }}
    >
     {recording ? (
      <div className="relative p-1">
       <svg
        className="pointer-events-none absolute inset-0 size-full -rotate-90 text-primary"
        viewBox="0 0 48 48"
        aria-hidden="true"
       >
        <circle
         cx="24"
         cy="24"
         r="23"
         fill="none"
         stroke="currentColor"
         strokeWidth="2"
         pathLength="1"
         strokeDasharray="1"
         strokeDashoffset={1 - recording.progressRatio}
        />
       </svg>
       {recording.play}
      </div>
     ) : (
      readAloudControls
     )}
     {yieldsBar ? null : resize}
    </div>
   ) : (
    <div className="pointer-events-auto @container grid w-full max-w-6xl min-w-0 items-center rounded-xl border border-border-default bg-surface-raised px-1 pb-1 shadow-tactile-dock sm:px-3 sm:pb-2 xl:py-2">
     <div
      className={cn(
       "flex min-w-0 flex-wrap items-center justify-between gap-x-1 sm:gap-x-3 xl:flex-nowrap",
       recording && "@max-xs:grid @max-xs:grid-cols-[minmax(0,1fr)_auto_auto] @max-xs:gap-x-0",
      )}
     >
      <div className="min-w-0 flex-1 sm:max-w-48">
       <SourcePicker
        sources={sources}
        current={current}
        onSelectSource={onSelectSource}
        recording={recording}
       />
      </div>
      {recording ? (
       <>
        <div className="flex shrink-0 items-center sm:gap-2">
         {recording.rewind}
         {recording.play}
         {recording.forward}
        </div>
        <Typography variant="caption" tone="secondary" className="hidden tabular-nums sm:block">
         {recording.elapsed}
         <span className="xl:hidden"> / {recording.total}</span>
        </Typography>
        <div className="order-first flex basis-full px-2 @max-xs:col-span-2 xl:order-none xl:min-w-0 xl:flex-1">
         {recording.seek}
        </div>
        <Typography variant="caption" tone="secondary" className="hidden tabular-nums xl:block">
         {recording.total}
        </Typography>
        <div className="@max-xs:order-first">{recording.speed}</div>
       </>
      ) : (
       <>
        <Typography variant="caption" tone="muted" className="hidden sm:block">
         {t("noRecording")}
        </Typography>
        {readAloudControls}
       </>
      )}
      <div className="justify-self-end border-l border-border-default sm:pl-2">{resize}</div>
     </div>
     {recording?.error}
    </div>
   )}
   {mini && recording?.error ? (
    <div className="pointer-events-auto rounded-lg bg-surface p-2">{recording.error}</div>
   ) : null}
  </div>
 );
}
