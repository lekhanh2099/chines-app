"use client";

import { Keyboard } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import {
 BasePopover as Popover,
 BasePopoverPopup,
 BasePopoverPositioner,
 BasePopoverTrigger,
} from "@/components/ui/overlays/base-popover";

type ShortcutRow = readonly [keys: string, label: string];

/** Keyboard shortcuts of the lesson dictation player, in a non-modal popover. */
export function LessonDictationShortcutLegend() {
 const t = useTranslations("Dictation.lesson");
 const rows: ShortcutRow[] = [
  ["Ctrl", t("keyPlayPause")],
  ["⌥/Alt R", t("keyReplay")],
  ["⌥/Alt ← →", t("keySeek")],
  ["⌥/Alt ↑ ↓", t("keyRate")],
  ["Enter", t("keyConfirm")],
  ["Shift Enter", t("keyNewline")],
  ["Ctrl/⌘ ← →", t("keyNavigate")],
  ["⌥/Alt L", t("keyLoop")],
  ["Ctrl/⌘ Enter", t("keyCheckPassage")],
 ];

 return (
  <Popover.Root modal={false}>
   <BasePopoverTrigger aria-label={t("shortcutAria")}>
    <Keyboard data-icon="inline-start" />
    {t("shortcuts")}
   </BasePopoverTrigger>
   <Popover.Portal>
    <BasePopoverPositioner
     side="bottom"
     align="end"
     sideOffset={8}
     collisionPadding={12}
     positionMethod="fixed"
    >
     <BasePopoverPopup variant="menu" initialFocus={false} finalFocus={false}>
      <div className="grid w-80 max-w-[calc(100vw-2rem)] gap-3">
       <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
        {rows.map(([keys, label]) => (
         <div key={keys} className="contents">
          <kbd>
           <Badge size="sm" casing="natural">
            {keys}
           </Badge>
          </kbd>
          <Typography as="span" variant="caption" tone="muted">
           {label}
          </Typography>
         </div>
        ))}
       </div>
       <Typography as="p" variant="caption" tone="muted" scale="fine" emphasis="italic">
        {t("imeNote")}
       </Typography>
      </div>
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </Popover.Portal>
  </Popover.Root>
 );
}
