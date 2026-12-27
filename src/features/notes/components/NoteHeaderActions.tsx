"use client";

import type { ReactNode } from "react";
import type { MutationStatus } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import {
 Columns2,
 Download,
 Ellipsis,
 Eye,
 FileText,
 PanelTopClose,
 PanelTopOpen,
 Pencil,
 Settings2,
 TextAlignStart,
 Trash2,
 Upload,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import {
 DropdownMenu,
 DropdownMenuCheckboxItem,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { useNoteLayout } from "@/features/notes/hooks/useNoteLayout";
import { SaveStatusBadge } from "./NoteEditorSaveStatusBadge";

/** What an open PDF adds to the note's actions in the top bar. */
export type NotePdfHeaderParts = {
 /** Buttons before the "…" menu. */
 controls: ReactNode;
 menuItems: ReactNode;
 removeItem: ReactNode;
 /** Where the actions go while the PDF covers the top bar. */
 slot?: HTMLElement;
};

/**
 * The open note's actions, drawn into the app's top bar: the view choice, then
 * one "…" menu that also holds the PDF's own actions, with deleting last.
 */
export function NoteHeaderActions({
 slot,
 pdf,
 view,
 onViewChange,
 pdfInSplit,
 onPdfInSplitChange,
 saveStatus,
 onRetrySave,
 isReadOnly,
 onReadOnlyChange,
 isToolbarVisible,
 onToolbarVisibleChange,
 isImporting,
 onImport,
 onExport,
 onEditMetadata,
 onDelete,
}: {
 slot?: HTMLElement;
 pdf?: NotePdfHeaderParts;
 /** "pdf", "split" or "note". */
 view: string;
 onViewChange: (view: string) => void;
 /** Whether the split view's first side is the PDF instead of the reading text. */
 pdfInSplit: boolean;
 onPdfInSplitChange: (pdfInSplit: boolean) => void;
 saveStatus: MutationStatus;
 onRetrySave: () => void;
 isReadOnly: boolean;
 onReadOnlyChange: (readOnly: boolean) => void;
 isToolbarVisible: boolean;
 onToolbarVisibleChange: (visible: boolean) => void;
 isImporting: boolean;
 onImport: () => void;
 onExport: () => void;
 onEditMetadata: () => void;
 onDelete: () => void;
}) {
 const t = useTranslations("Notes.editor");
 const { isDesktop, isPhone } = useNoteLayout();
 const target = pdf?.slot ?? slot;
 if (!target) return null;

 const covered = Boolean(pdf?.slot);
 const showsText = view !== "pdf";
 const editModeLabel = isReadOnly ? t("editMode") : t("viewMode");
 const toolbarLabel = isToolbarVisible ? t("hideToolbar") : t("showToolbar");
 const views = [
  { key: "pdf", label: t("views.pdf"), icon: FileText },
  { key: "split", label: t("views.split"), icon: Columns2, disabled: isImporting },
  { key: "note", label: t("views.note"), icon: TextAlignStart },
 ];
 const viewChoice = (
  <DropdownMenuRadioGroup value={view} onValueChange={onViewChange}>
   {views.map(({ key, label, icon: Icon, disabled }) => (
    <DropdownMenuRadioItem key={key} value={key} disabled={disabled} indicator="end">
     <Icon />
     {label}
    </DropdownMenuRadioItem>
   ))}
  </DropdownMenuRadioGroup>
 );

 return createPortal(
  <>
   {showsText || saveStatus === "error" ? (
    <SaveStatusBadge status={saveStatus} onRetry={onRetrySave} />
   ) : null}
   {isDesktop && showsText && !covered ? (
    <>
     <Button
      type="button"
      variant="navigationRail"
      size="icon-toolbar"
      aria-pressed={!isReadOnly}
      onClick={() => onReadOnlyChange(!isReadOnly)}
      title={editModeLabel}
      aria-label={editModeLabel}
     >
      {isReadOnly ? <Eye /> : <Pencil />}
     </Button>
     {isReadOnly ? null : (
      <Button
       type="button"
       variant="navigationRail"
       size="icon-toolbar"
       aria-pressed={isToolbarVisible}
       onClick={() => onToolbarVisibleChange(!isToolbarVisible)}
       title={toolbarLabel}
       aria-label={toolbarLabel}
      >
       {isToolbarVisible ? <PanelTopClose /> : <PanelTopOpen />}
      </Button>
     )}
    </>
   ) : null}
   {isDesktop && !covered ? (
    <SegmentedControl
     className="w-auto shrink-0"
     aria-label={t("viewLabel")}
     value={view}
     onChange={onViewChange}
     items={views}
    />
   ) : null}
   {pdf?.controls}
   {isPhone && !covered ? (
    <DropdownMenu>
     <DropdownMenuTrigger asChild>
      <Button type="button" variant="ghost" size="icon" aria-label={t("viewLabel")}>
       <Columns2 />
      </Button>
     </DropdownMenuTrigger>
     <DropdownMenuContent align="end">{viewChoice}</DropdownMenuContent>
    </DropdownMenu>
   ) : null}

   <DropdownMenu>
    <DropdownMenuTrigger asChild>
     <Button
      type="button"
      variant="ghost"
      size={isDesktop ? "icon-toolbar" : "icon"}
      aria-label={t("options")}
      title={t("options")}
     >
      <Ellipsis />
     </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
     align="end"
     width="lg"
     className="max-h-(--radix-dropdown-menu-content-available-height)"
    >
     {isDesktop || isPhone || covered ? null : (
      <>
       <DropdownMenuLabel>{t("viewLabel")}</DropdownMenuLabel>
       {viewChoice}
       <DropdownMenuSeparator />
      </>
     )}
     {view === "split" && !covered ? (
      <DropdownMenuCheckboxItem
       checked={pdfInSplit}
       onCheckedChange={(checked) => onPdfInSplitChange(checked === true)}
      >
       {t("pdfInSplit")}
      </DropdownMenuCheckboxItem>
     ) : null}
     {!isDesktop && showsText && !covered ? (
      <>
       <DropdownMenuItem onSelect={() => onReadOnlyChange(!isReadOnly)}>
        {isReadOnly ? <Pencil /> : <Eye />}
        {isReadOnly ? t("editMode") : t("viewModeAction")}
       </DropdownMenuItem>
       {isReadOnly ? null : (
        <DropdownMenuItem onSelect={() => onToolbarVisibleChange(!isToolbarVisible)}>
         {isToolbarVisible ? <PanelTopClose /> : <PanelTopOpen />}
         {toolbarLabel}
        </DropdownMenuItem>
       )}
       <DropdownMenuSeparator />
      </>
     ) : null}
     {pdf?.menuItems}
     {covered ? null : (
      <>
       <DropdownMenuItem onSelect={onEditMetadata}>
        <Settings2 />
        {t("metadata")}
       </DropdownMenuItem>
       <DropdownMenuItem disabled={isImporting} onSelect={onImport}>
        <Upload />
        {t("importAction")}
       </DropdownMenuItem>
       <DropdownMenuItem onSelect={onExport}>
        <Download />
        {t("exportAction")}
       </DropdownMenuItem>
       <DropdownMenuSeparator />
      </>
     )}
     {pdf?.removeItem}
     <DropdownMenuItem tone="destructive" onSelect={onDelete}>
      <Trash2 />
      {t("delete")}
     </DropdownMenuItem>
    </DropdownMenuContent>
   </DropdownMenu>
  </>,
  target,
 );
}
