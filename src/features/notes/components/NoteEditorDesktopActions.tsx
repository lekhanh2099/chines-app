"use client";

import type { ComponentProps, Dispatch, RefObject, SetStateAction } from "react";
import type { MutationStatus } from "@tanstack/react-query";
import {
 Download,
 Eye,
 FileText,
 PanelLeft,
 PanelLeftClose,
 PanelTopClose,
 PanelTopOpen,
 Pencil,
 Trash2,
 Upload,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { NoteLibraryMetadataDialog } from "@/features/notes/components/NoteLibraryMetadataDialog";
import { SaveStatusBadge } from "./NoteEditorSaveStatusBadge";

/** Inline note editor actions rendered into the desktop header slot. */
export function NoteEditorDesktopActions({
 note,
 displaySaveStatus,
 handleRetrySave,
 importInputRef,
 isReadOnlyMode,
 setReadOnlyOverride,
 isToolbarVisible,
 setIsToolbarVisible,
 isSplitView,
 handleToggleSplitView,
 isImporting,
 handleExport,
 setShowDeleteConfirm,
 isPdfView,
 handleTogglePdfView,
}: {
 note: ComponentProps<typeof NoteLibraryMetadataDialog>["note"];
 displaySaveStatus: MutationStatus;
 handleRetrySave: () => void;
 importInputRef: RefObject<HTMLInputElement | null>;
 isReadOnlyMode: boolean;
 setReadOnlyOverride: (readOnly: boolean) => void;
 isToolbarVisible: boolean;
 setIsToolbarVisible: Dispatch<SetStateAction<boolean>>;
 isSplitView: boolean;
 handleToggleSplitView: () => void;
 isImporting: boolean;
 handleExport: () => void;
 setShowDeleteConfirm: Dispatch<SetStateAction<boolean>>;
 isPdfView: boolean;
 handleTogglePdfView: () => void;
}) {
 const t = useTranslations("Notes.editor");
 const editModeLabel = isReadOnlyMode ? t("editMode") : t("viewMode");
 const toolbarLabel = isToolbarVisible ? t("hideToolbar") : t("showToolbar");
 const splitLabel = isSplitView ? t("disableSplit") : t("enableSplit");
 const splitTitle = isSplitView ? t("disableSplitShortcut") : t("enableSplitShortcut");
 const pdfLabel = isPdfView ? t("pdf.close") : t("pdf.open");

 return (
  <div className="hidden min-w-max items-center gap-1 xl:flex">
   <SaveStatusBadge status={displaySaveStatus} onRetry={handleRetrySave} />
   {/* The text editor is hidden behind a PDF-only view, so are its controls. */}
   {isPdfView && !isSplitView ? null : (
    <>
     <Button
      type="button"
      variant="navigationRail"
      size="icon-toolbar"
      aria-pressed={!isReadOnlyMode}
      onClick={() => setReadOnlyOverride(!isReadOnlyMode)}
      title={editModeLabel}
      aria-label={editModeLabel}
     >
      {isReadOnlyMode ? <Eye /> : <Pencil />}
     </Button>
     {!isReadOnlyMode ? (
      <Button
       type="button"
       variant="navigationRail"
       size="icon-toolbar"
       aria-pressed={isToolbarVisible}
       onClick={() => setIsToolbarVisible((current) => !current)}
       title={toolbarLabel}
       aria-label={toolbarLabel}
      >
       {isToolbarVisible ? <PanelTopClose /> : <PanelTopOpen />}
      </Button>
     ) : null}
    </>
   )}
   <Button
    type="button"
    variant="navigationRail"
    size="icon-toolbar"
    aria-pressed={isPdfView}
    onClick={handleTogglePdfView}
    title={pdfLabel}
    aria-label={pdfLabel}
   >
    <FileText />
   </Button>
   <Button
    type="button"
    variant="navigationRail"
    size="icon-toolbar"
    aria-pressed={isSplitView}
    disabled={isImporting}
    onClick={handleToggleSplitView}
    title={splitTitle}
    aria-label={splitLabel}
   >
    {isSplitView ? <PanelLeftClose /> : <PanelLeft />}
   </Button>
   <Button
    type="button"
    variant="ghost"
    size="icon-toolbar"
    disabled={isImporting}
    onClick={() => importInputRef.current?.click()}
    title={t("import")}
    aria-label={t("import")}
    className="hidden shrink-0 xl:inline-flex"
   >
    <Upload />
   </Button>
   <Button
    type="button"
    variant="ghost"
    size="icon-toolbar"
    onClick={handleExport}
    title={t("export")}
    aria-label={t("export")}
    className="hidden shrink-0 xl:inline-flex"
   >
    <Download />
   </Button>
   <NoteLibraryMetadataDialog note={note} />
   <Button
    type="button"
    variant="ghost"
    size="icon-toolbar"
    title={t("delete")}
    aria-label={t("delete")}
    className="shrink-0"
    onClick={() => setShowDeleteConfirm(true)}
   >
    <Trash2 />
   </Button>
  </div>
 );
}
