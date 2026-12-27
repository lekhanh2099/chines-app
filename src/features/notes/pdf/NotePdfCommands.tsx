"use client";

import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Expand, FileX, Minimize, PanelLeft } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { DropdownMenuItem } from "@/components/ui/overlays/dropdown-menu";
import type { NotePdfHeaderParts } from "@/features/notes/components/NoteHeaderActions";
import { useNoteLayout } from "@/features/notes/hooks/useNoteLayout";
import type { usePdfAnnotations } from "@/features/reading/pdf/usePdfAnnotations";
import { NotePdfMenuItems, NotePdfSaveButton, NotePdfSaveItem } from "./NotePdfMenuItems";
import { NotePdfBottomBar, NotePdfPalette } from "./NotePdfPalette";
import { NotePdfToolbar } from "./NotePdfToolbar";

const COMPACT_ROW_WIDTH_PX = 704;

type ToolbarProps = ComponentProps<typeof NotePdfToolbar>;

/** The viewer's elements that receive the current page's controls. */
export type NotePdfSlots = {
 row: HTMLElement;
 overlay: HTMLElement;
 bottom: HTMLElement;
 /** Takes the header actions while the PDF covers the app header. */
 cover: HTMLElement;
};

/**
 * Every control of the current page, placed for the screen: a labelled row on a
 * desktop, a floating palette on a tablet, a bottom row on a phone. The rest
 * goes to the note's actions in the top bar.
 */
export function NotePdfCommands({
 slots,
 annotations,
 palettePlace,
 renderHeader,
 onReplace,
 onRemove,
 ...toolbar
}: Omit<ToolbarProps, "canEdit" | "compact"> & {
 slots: NotePdfSlots;
 annotations: ReturnType<typeof usePdfAnnotations>;
 palettePlace: ComponentProps<typeof NotePdfPalette>["place"];
 renderHeader: (pdf?: NotePdfHeaderParts) => ReactNode;
 onReplace: () => void;
 onRemove: () => void;
}) {
 const t = useTranslations("Notes.editor.pdf");
 const { isDesktop, isPhone } = useNoteLayout();
 const { ink, viewport, pageNumber, pageCount, sidebarOpen, onToggleSidebar } = toolbar;
 const { canEdit, strokes } = annotations;
 const { row } = slots;
 // The menu is in the top bar, so the row is measured instead of a container query.
 const [compact, setCompact] = useState(false);
 useEffect(() => {
  const observer = new ResizeObserver(([entry]) => {
   if (entry) setCompact(entry.contentRect.width < COMPACT_ROW_WIDTH_PX);
  });
  observer.observe(row);
  return () => observer.disconnect();
 }, [row]);

 const expandLabel = viewport.isFullscreen ? t("exitExpand") : t("expand");
 const showsPageButton = !isDesktop && !(isPhone && !viewport.isFullscreen);
 // A desktop row too narrow for its own button gives way to this one once expanded.
 const showsExpandButton = viewport.isFullscreen ? !isDesktop || compact : !isDesktop && !isPhone;
 const pageButton = (
  <Button
   type="button"
   variant="navigationRail"
   size="touch"
   aria-label={t("pageOf", { page: pageNumber, total: pageCount })}
   aria-pressed={sidebarOpen}
   onClick={onToggleSidebar}
  >
   <PanelLeft data-icon="inline-start" />
   {pageNumber} / {pageCount}
  </Button>
 );

 return (
  <>
   {isDesktop
    ? createPortal(<NotePdfToolbar {...toolbar} canEdit={canEdit} compact={compact} />, row)
    : isPhone
      ? createPortal(<NotePdfBottomBar ink={ink} canEdit={canEdit} />, slots.bottom)
      : createPortal(
         <NotePdfPalette ink={ink} canEdit={canEdit} place={palettePlace} />,
         slots.overlay,
        )}
   {isPhone && !viewport.isFullscreen
    ? createPortal(
       <Button
        type="button"
        variant="outline"
        size="toolbar"
        className="pointer-events-auto absolute end-0 top-0"
        aria-label={t("pageOf", { page: pageNumber, total: pageCount })}
        aria-pressed={sidebarOpen}
        onClick={onToggleSidebar}
       >
        {pageNumber} / {pageCount}
       </Button>,
       slots.overlay,
      )
    : null}
   {renderHeader({
    slot: viewport.isFullscreen ? slots.cover : undefined,
    controls: (
     <>
      <NotePdfSaveButton annotations={annotations} onlyFailure={isDesktop || isPhone} />
      {showsPageButton ? pageButton : null}
      {showsExpandButton ? (
       <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={expandLabel}
        title={expandLabel}
        aria-pressed={viewport.isFullscreen}
        onClick={() => void viewport.toggleFullscreen()}
       >
        {viewport.isFullscreen ? <Minimize /> : <Expand />}
       </Button>
      ) : null}
     </>
    ),
    menuItems: (
     <>
      <NotePdfSaveItem annotations={annotations} />
      <NotePdfMenuItems
       ink={ink}
       canClear={canEdit && strokes.length > 0}
       compact={!isDesktop || compact}
       offersFullscreen={!viewport.isFullscreen && !showsExpandButton}
       viewport={viewport}
       onReplace={onReplace}
      />
     </>
    ),
    removeItem: (
     <DropdownMenuItem tone="destructive" onSelect={onRemove}>
      <FileX />
      {t("remove")}
     </DropdownMenuItem>
    ),
   })}
  </>
 );
}
