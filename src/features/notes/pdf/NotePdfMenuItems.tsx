"use client";

import {
 CloudAlert,
 CloudCheck,
 CloudUpload,
 Expand,
 Loader2,
 Replace,
 Timer,
 Trash2,
 ZoomIn,
 ZoomOut,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import {
 DropdownMenuCheckboxItem,
 DropdownMenuItem,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuSeparator,
 DropdownMenuSub,
 DropdownMenuSubContent,
 DropdownMenuSubTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { PDF_MAX_ZOOM, PDF_MIN_ZOOM } from "@/features/reading/pdf/pdf-viewer-utils";
import type { usePdfAnnotations } from "@/features/reading/pdf/usePdfAnnotations";
import type { usePdfPageViewport } from "@/features/reading/pdf/usePdfPageViewport";
import type { PdfPageInk } from "./NotePdfToolOptions";

type PdfAnnotations = ReturnType<typeof usePdfAnnotations>;
type PdfViewport = ReturnType<typeof usePdfPageViewport>;

/** Hold durations offered for opening the quick-action menu (0 turns it off). */
const QUICK_ACTIONS_HOLD_OPTIONS = [1000, 2000, 3000, 0];

/** What the ink's save state is called, its icon, and what pressing it does. */
function useInkSaveStatus(annotations: PdfAnnotations) {
 const t = useTranslations("Notes.editor.pdf");
 const reader = useTranslations("Reader.pdf");
 const save = () => void annotations.retrySave().catch(() => {});

 if (annotations.loadFailed) {
  return {
   failed: true,
   label: reader("annotationError"),
   icon: <CloudAlert className="text-danger-text" />,
   disabled: false,
   act: () => void annotations.retryLoad(),
  };
 }
 if (annotations.saveFailed && !annotations.conflict.active) {
  return {
   failed: true,
   label: t("saveError"),
   icon: <CloudAlert className="text-danger-text" />,
   disabled: false,
   act: save,
  };
 }
 if (annotations.isSaving) {
  return {
   failed: false,
   label: t("saving"),
   icon: <Loader2 className="animate-spin" />,
   disabled: true,
   act: save,
  };
 }
 // Saved automatically shortly after drawing pauses; pressing saves right away.
 return {
  failed: false,
  label: annotations.isQueued ? t("autoSaving") : t("saved"),
  icon: annotations.isQueued ? <CloudUpload /> : <CloudCheck />,
  disabled: !annotations.canEdit,
  act: save,
 };
}

/** Save state in the top bar. `onlyFailure` keeps it out of the way until something is wrong. */
export function NotePdfSaveButton({
 annotations,
 onlyFailure,
}: {
 annotations: PdfAnnotations;
 onlyFailure: boolean;
}) {
 const status = useInkSaveStatus(annotations);
 if (onlyFailure && !status.failed) return null;
 return (
  <Button
   type="button"
   variant="ghost"
   size="icon"
   aria-label={status.label}
   title={status.label}
   disabled={status.disabled}
   onClick={status.act}
  >
   {status.icon}
  </Button>
 );
}

/** Save state as the first row of the "…" menu. */
export function NotePdfSaveItem({ annotations }: { annotations: PdfAnnotations }) {
 const status = useInkSaveStatus(annotations);
 return (
  <DropdownMenuItem disabled={status.disabled} onSelect={status.act}>
   {status.icon}
   <span>{status.label}</span>
  </DropdownMenuItem>
 );
}

/** The PDF's own rows in the note's "…" menu; zoom and fullscreen when no toolbar shows them. */
export function NotePdfMenuItems({
 ink,
 canClear,
 compact,
 offersFullscreen,
 viewport,
 onReplace,
}: {
 ink: PdfPageInk;
 canClear: boolean;
 /** No toolbar shows zoom. */
 compact: boolean;
 /** No button shows fullscreen. */
 offersFullscreen: boolean;
 viewport: Pick<
  PdfViewport,
  | "zoom"
  | "zoomIn"
  | "zoomOut"
  | "fitToContainer"
  | "setFitToContainer"
  | "isFullscreen"
  | "toggleFullscreen"
 >;
 onReplace: () => void;
}) {
 const t = useTranslations("Notes.editor.pdf");
 const reader = useTranslations("Reader.pdf");

 return (
  <>
   {compact ? (
    <>
     <DropdownMenuItem
      disabled={!viewport.fitToContainer && viewport.zoom >= PDF_MAX_ZOOM}
      onSelect={(event) => {
       event.preventDefault();
       viewport.zoomIn();
      }}
     >
      <ZoomIn />
      <span>{reader("zoomIn")}</span>
     </DropdownMenuItem>
     <DropdownMenuItem
      disabled={!viewport.fitToContainer && viewport.zoom <= PDF_MIN_ZOOM}
      onSelect={(event) => {
       event.preventDefault();
       viewport.zoomOut();
      }}
     >
      <ZoomOut />
      <span>{reader("zoomOut")}</span>
     </DropdownMenuItem>
     <DropdownMenuCheckboxItem
      checked={viewport.fitToContainer}
      onSelect={(event) => event.preventDefault()}
      onCheckedChange={() => viewport.setFitToContainer(true)}
     >
      <span>{reader("fitWidth")}</span>
     </DropdownMenuCheckboxItem>
     {offersFullscreen ? (
      <DropdownMenuItem onSelect={() => void viewport.toggleFullscreen()}>
       <Expand />
       <span>{reader("fullscreen")}</span>
      </DropdownMenuItem>
     ) : null}
     <DropdownMenuSeparator />
    </>
   ) : null}
   <DropdownMenuCheckboxItem
    checked={ink.touchInk}
    onSelect={(event) => event.preventDefault()}
    onCheckedChange={(checked) => ink.setTouchInk(checked === true)}
   >
    <span>{t("fingerInk")}</span>
   </DropdownMenuCheckboxItem>
   <DropdownMenuSub>
    <DropdownMenuSubTrigger>
     <Timer />
     {t("quickActionsHold")}
    </DropdownMenuSubTrigger>
    <DropdownMenuSubContent>
     <DropdownMenuRadioGroup
      value={String(ink.quickActionsHoldMs)}
      onValueChange={(value) => ink.setQuickActionsHoldMs(Number(value))}
     >
      {QUICK_ACTIONS_HOLD_OPTIONS.map((milliseconds) => (
       <DropdownMenuRadioItem
        key={milliseconds}
        value={String(milliseconds)}
        onSelect={(event) => event.preventDefault()}
       >
        {milliseconds
         ? t("quickActionsHoldSeconds", { seconds: milliseconds / 1000 })
         : t("quickActionsHoldOff")}
       </DropdownMenuRadioItem>
      ))}
     </DropdownMenuRadioGroup>
    </DropdownMenuSubContent>
   </DropdownMenuSub>
   <DropdownMenuItem disabled={!canClear} onSelect={ink.clear}>
    <Trash2 />
    <span>{t("clearPage")}</span>
   </DropdownMenuItem>
   <DropdownMenuItem onSelect={onReplace}>
    <Replace />
    <span>{t("replace")}</span>
   </DropdownMenuItem>
   <DropdownMenuSeparator />
  </>
 );
}
