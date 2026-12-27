"use client";

import { useState, type ReactNode } from "react";
import {
 ChevronLeft,
 ChevronRight,
 Eraser,
 Expand,
 Hand,
 Highlighter,
 Minimize,
 PanelLeft,
 Pen,
 Redo2,
 Undo2,
 ZoomIn,
 ZoomOut,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Input } from "@/components/ui/forms/input";
import { PDF_MAX_ZOOM, PDF_MIN_ZOOM } from "@/features/reading/pdf/pdf-viewer-utils";
import type { usePdfPageViewport } from "@/features/reading/pdf/usePdfPageViewport";
import {
 InkSwatch,
 NotePdfColorSwatches,
 NotePdfToolOptionsPopover,
 useNotePdfToolChoice,
 type PdfPageInk,
} from "./NotePdfToolOptions";

/** Previous page, the page number to type into, and next page. */
export function NotePdfPageNavigator({
 pageNumber,
 pageCount,
 onGoToPage,
}: {
 pageNumber: number;
 pageCount: number;
 onGoToPage: (page: number) => void;
}) {
 const t = useTranslations("Notes.editor.pdf");
 const [draft, setDraft] = useState("");
 const [editing, setEditing] = useState(false);

 return (
  <div className="flex shrink-0 items-center gap-1">
   <Button
    type="button"
    variant="ghost"
    size="icon-toolbar"
    aria-label={t("previousPage")}
    disabled={pageNumber <= 1}
    onClick={() => onGoToPage(pageNumber - 1)}
   >
    <ChevronLeft />
   </Button>
   <form
    className="flex items-center gap-1"
    onSubmit={(event) => {
     event.preventDefault();
     if (editing && draft) onGoToPage(Number(draft));
     setEditing(false);
    }}
   >
    <Input
     aria-label={t("goToPage")}
     inputMode="numeric"
     enterKeyHint="go"
     density="compact"
     className="min-w-9 text-center"
     // Wide enough for the largest page number (e.g. "297").
     style={{ inlineSize: `calc(${String(pageCount).length}ch + 1.5rem + 2px)` }}
     value={editing ? draft : String(pageNumber)}
     onChange={(event) => {
      setDraft(event.target.value.replace(/\D/gu, ""));
      setEditing(true);
     }}
     onBlur={() => setEditing(false)}
    />
    <Typography as="span" variant="caption" tone="muted" className="whitespace-nowrap">
     / {pageCount}
    </Typography>
   </form>
   <Button
    type="button"
    variant="ghost"
    size="icon-toolbar"
    aria-label={t("nextPage")}
    disabled={pageNumber >= pageCount}
    onClick={() => onGoToPage(pageNumber + 1)}
   >
    <ChevronRight />
   </Button>
  </div>
 );
}

/**
 * The desktop command row of a note PDF: pages on the left, labelled ink tools
 * in the middle, zoom on the right. Pressing the tool in use opens its options.
 */
export function NotePdfToolbar({
 fileName,
 pageNumber,
 pageCount,
 onGoToPage,
 ink,
 canEdit,
 viewport,
 compact,
 sidebarOpen,
 onToggleSidebar,
}: {
 fileName: string;
 pageNumber: number;
 pageCount: number;
 onGoToPage: (page: number) => void;
 ink: PdfPageInk;
 canEdit: boolean;
 viewport: Pick<
  ReturnType<typeof usePdfPageViewport>,
  | "zoom"
  | "zoomIn"
  | "zoomOut"
  | "fitToContainer"
  | "setFitToContainer"
  | "isFullscreen"
  | "toggleFullscreen"
 >;
 /** The row is too narrow for zoom and fullscreen; the "…" menu has them. */
 compact: boolean;
 sidebarOpen: boolean;
 onToggleSidebar: () => void;
}) {
 const t = useTranslations("Notes.editor.pdf");
 const reader = useTranslations("Reader.pdf");
 const { drawingTool } = ink;
 const choice = useNotePdfToolChoice(ink);
 const expandLabel = viewport.isFullscreen ? t("exitExpand") : t("expand");

 return (
  <div className="@container flex min-h-12 min-w-0 items-center gap-1 px-2 py-1">
   <div className="flex shrink-0 items-center gap-1" title={fileName}>
    <Button
     type="button"
     variant="navigationRail"
     size="icon-toolbar"
     aria-label={t("pages")}
     aria-pressed={sidebarOpen}
     onClick={onToggleSidebar}
    >
     <PanelLeft />
    </Button>
    <NotePdfPageNavigator pageNumber={pageNumber} pageCount={pageCount} onGoToPage={onGoToPage} />
   </div>

   {/* Centred when it fits; scrolls sideways instead of wrapping when it does not. */}
   <div className="no-scrollbar min-w-0 flex-1 overflow-x-auto overflow-y-hidden">
    <div className="mx-auto flex w-max items-center gap-1" role="toolbar" aria-label={t("tools")}>
     <LabelledTool
      label={t("toolNames.read")}
      title={reader("pan")}
      icon={<Hand data-icon="inline-start" />}
      pressed={drawingTool === null}
      onPress={(button) => choice.chooseTool(button, null)}
     />
     <LabelledTool
      label={t("toolNames.pen")}
      title={reader("pen")}
      icon={<Pen data-icon="inline-start" />}
      pressed={drawingTool === "pen"}
      disabled={!canEdit}
      onPress={(button) => choice.chooseTool(button, "pen")}
     />
     <LabelledTool
      label={t("toolNames.highlighter")}
      title={reader("highlighter")}
      icon={<Highlighter data-icon="inline-start" />}
      pressed={drawingTool === "highlighter"}
      disabled={!canEdit}
      onPress={(button) => choice.chooseTool(button, "highlighter")}
     />
     <LabelledTool
      label={t("toolNames.eraser")}
      title={reader("eraser")}
      icon={<Eraser data-icon="inline-start" />}
      pressed={drawingTool === "eraser"}
      disabled={!canEdit}
      onPress={(button) => choice.chooseTool(button, "eraser")}
     />
     {drawingTool === "pen" ? (
      <>
       <span className="h-6 w-px bg-border-subtle" aria-hidden="true" />
       <NotePdfColorSwatches ink={ink} className="hidden @[52rem]:flex" />
       <Button
        type="button"
        size="icon-toolbar"
        variant="ghost"
        className="@[52rem]:hidden"
        aria-label={reader("penColor")}
        aria-haspopup="dialog"
        onClick={(event) => choice.openOptions(event.currentTarget)}
       >
        <InkSwatch color={ink.color} />
       </Button>
      </>
     ) : null}
     <span className="h-6 w-px bg-border-subtle" aria-hidden="true" />
     <Button
      type="button"
      size="icon-toolbar"
      variant="ghost"
      aria-label={reader("undo")}
      disabled={!canEdit || ink.past.length === 0}
      onClick={ink.undo}
     >
      <Undo2 />
     </Button>
     <Button
      type="button"
      size="icon-toolbar"
      variant="ghost"
      aria-label={reader("redo")}
      disabled={!canEdit || ink.future.length === 0}
      onClick={ink.redo}
     >
      <Redo2 />
     </Button>
    </div>
   </div>

   {compact ? null : (
    <div className="flex shrink-0 items-center gap-0.5">
     <Button
      type="button"
      variant="ghost"
      size="icon-toolbar"
      aria-label={reader("zoomOut")}
      disabled={!viewport.fitToContainer && viewport.zoom <= PDF_MIN_ZOOM}
      onClick={viewport.zoomOut}
     >
      <ZoomOut />
     </Button>
     <Button
      type="button"
      variant="ghost"
      size="toolbar"
      className="min-w-22"
      title={reader("fitWidth")}
      aria-pressed={viewport.fitToContainer}
      onClick={() => viewport.setFitToContainer(true)}
     >
      {viewport.fitToContainer ? reader("fitWidth") : `${Math.round(viewport.zoom)}%`}
     </Button>
     <Button
      type="button"
      variant="ghost"
      size="icon-toolbar"
      aria-label={reader("zoomIn")}
      disabled={!viewport.fitToContainer && viewport.zoom >= PDF_MAX_ZOOM}
      onClick={viewport.zoomIn}
     >
      <ZoomIn />
     </Button>
     <Button
      type="button"
      variant="ghost"
      size="icon-toolbar"
      aria-label={expandLabel}
      title={expandLabel}
      aria-pressed={viewport.isFullscreen}
      onClick={() => void viewport.toggleFullscreen()}
     >
      {viewport.isFullscreen ? <Minimize /> : <Expand />}
     </Button>
    </div>
   )}

   <NotePdfToolOptionsPopover ink={ink} choice={choice} side="bottom" />
  </div>
 );
}

/** A tool with its name beside the icon while the row has room for it. */
function LabelledTool({
 label,
 title,
 icon,
 pressed,
 disabled = false,
 onPress,
}: {
 label: string;
 title: string;
 icon: ReactNode;
 pressed: boolean;
 disabled?: boolean;
 onPress: (button: HTMLElement) => void;
}) {
 return (
  <Button
   type="button"
   size="toolbar"
   variant={pressed ? "active" : "navigation"}
   title={title}
   aria-pressed={pressed}
   disabled={disabled}
   onClick={(event) => onPress(event.currentTarget)}
  >
   {icon}
   <span className="sr-only @[64rem]:not-sr-only">{label}</span>
  </Button>
 );
}
