"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Editor } from "@/components/editor/Editor";
import { SplitViewEditor } from "@/components/editor/SplitViewEditor";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Input } from "@/components/ui/forms/input";
import { QueryErrorCard } from "@/components/ui/feedback/query-error-card";
import { Typography } from "@/components/ui/display/typography";
import { NoteLibraryMetadataDialog } from "@/features/notes/components/NoteLibraryMetadataDialog";
import { NoteConflictDialog } from "@/features/notes/components/NoteConflictDialog";
import { useNoteLayout } from "@/features/notes/hooks/useNoteLayout";
import { useNoteEditor } from "@/features/notes/hooks/useNoteEditor";
import { NotePdfPanel } from "@/features/notes/pdf/NotePdfPanel";
import { useNotePdf } from "@/features/notes/pdf/useNotePdf";
import { noteTabsStore } from "@/stores/notes/note-tabs-store";
import { NoteEditorDeleteDialog } from "./NoteEditorDeleteDialog";
import { NoteHeaderActions, type NotePdfHeaderParts } from "./NoteHeaderActions";
import { useNoteEditorPanelSync } from "./useNoteEditorPanelSync";

interface NoteEditorPanelProps {
 noteId: string;
 isVisible: boolean;
 /** The app header element that receives the visible note's actions. */
 headerSlot?: HTMLElement;
}

export function NoteEditorPanel({ noteId, isVisible, headerSlot }: NoteEditorPanelProps) {
 const t = useTranslations("Notes.editor");
 const common = useTranslations("Common");
 const notesLabels = useTranslations("Notes");
 const {
  note,
  isLoading,
  error,
  refetch,
  handleChange,
  handleReadingChange,
  importNote,
  exportNote,
  retrySave,
  conflict,
  resolveConflict,
  recoverableDrafts,
  recoverDraft,
  isImporting,
  importVersion,
  noteContent,
  readingContent,
  displaySaveStatus,
  updateSplitView,
  deleteNote: deleteNoteMutation,
  isDeleting,
 } = useNoteEditor(noteId);

 const notePdf = useNotePdf(noteId);
 const [isPdfView, setIsPdfView] = useState(false);
 // Open the PDF side whenever a (new) PDF becomes the note's PDF.
 const pdfAttachmentId = notePdf.attachment?.id ?? "";
 const [shownPdfAttachmentId, setShownPdfAttachmentId] = useState("");
 if (pdfAttachmentId !== shownPdfAttachmentId) {
  setShownPdfAttachmentId(pdfAttachmentId);
  if (pdfAttachmentId) setIsPdfView(true);
 }
 const { forgetDeletedNotePdf } = notePdf;

 // Every open tab keeps its data in sync, but its editor or PDF is built the
 // first time the tab is shown, so opening one note does not open them all.
 const [wasShown, setWasShown] = useState(isVisible);
 if (isVisible && !wasShown) setWasShown(true);

 const { closeTab } = noteTabsStore.actions;

 const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
 const [metadataOpen, setMetadataOpen] = useState(false);
 const { isPhone } = useNoteLayout();
 const [readOnlyOverride, setReadOnlyOverride] = useState<boolean | null>(null);
 const isReadOnlyMode = readOnlyOverride ?? isPhone;
 const [isToolbarVisible, setIsToolbarVisible] = useState(true);
 const importInputRef = useRef<HTMLInputElement>(null);
 const { isSplitView, handleToggleSplitView } = useNoteEditorPanelSync({
  noteId,
  isVisible,
  note,
  isImporting,
  updateSplitView,
 });

 const handleDelete = useCallback(async () => {
  if (isImporting) return;
  try {
   await deleteNoteMutation();
   await forgetDeletedNotePdf();
   toast.success(t("deleted"));
   setShowDeleteConfirm(false);
   closeTab(noteId);
  } catch {
   toast.error(t("deleteError"));
  }
 }, [closeTab, deleteNoteMutation, forgetDeletedNotePdf, isImporting, noteId, t]);

 const handleExport = useCallback(() => {
  try {
   exportNote();
   toast.success(t("exported"));
  } catch {
   toast.error(t("save.error"));
  }
 }, [exportNote, t]);

 const handleImportFile = useCallback(
  async (file: File) => {
   if (isImporting) return;
   try {
    await importNote(file);
    toast.success(t("imported"));
   } catch {
    toast.error(t("importError"));
   } finally {
    if (importInputRef.current) importInputRef.current.value = "";
   }
  },
  [importNote, isImporting, t],
 );

 const handleRetrySave = () => {
  void retrySave().catch(() => toast.error(t("save.error")));
 };

 const view = isSplitView ? "split" : isPdfView ? "pdf" : "note";
 const changeView = (next: string) => {
  if ((next === "split") !== isSplitView) handleToggleSplitView();
  // A split view starts with the PDF beside the note when there is one.
  setIsPdfView(next === "split" ? Boolean(notePdf.attachment) : next === "pdf");
 };
 const renderHeader = (pdf?: NotePdfHeaderParts) =>
  isVisible ? (
   <NoteHeaderActions
    slot={headerSlot}
    pdf={pdf}
    view={view}
    onViewChange={changeView}
    pdfInSplit={isPdfView}
    onPdfInSplitChange={setIsPdfView}
    saveStatus={displaySaveStatus}
    onRetrySave={handleRetrySave}
    isReadOnly={isReadOnlyMode}
    onReadOnlyChange={setReadOnlyOverride}
    isToolbarVisible={isToolbarVisible}
    onToolbarVisibleChange={setIsToolbarVisible}
    isImporting={isImporting}
    onImport={() => importInputRef.current?.click()}
    onExport={handleExport}
    onEditMetadata={() => setMetadataOpen(true)}
    onDelete={() => setShowDeleteConfirm(true)}
   />
  ) : null;

 if (!wasShown) return null;

 return (
  <div
   className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-bg-primary"
   style={{ display: isVisible ? "flex" : "none" }}
  >
   {/* Wait for the PDF lookup too: a note with a PDF opens on it, not on the text first. */}
   {isLoading || notePdf.isLoading ? (
    <AppLoading variant="page" />
   ) : error ? (
    <QueryErrorCard
     title={notesLabels("loadError.title")}
     description={notesLabels("loadError.description")}
     retryLabel={common("actions.retry")}
     onRetry={() => {
      void refetch();
     }}
    />
   ) : !note ? (
    <div className="flex h-full items-center justify-center">
     <Typography as="p" tone="muted">
      {t("notFound")}
     </Typography>
    </div>
   ) : (
    <>
     {conflict ? (
      <NoteConflictDialog
       localNote={note}
       serverNote={conflict}
       onResolve={resolveConflict}
       recoverableDrafts={recoverableDrafts}
       onRecover={recoverDraft}
      />
     ) : null}
     <Input
      ref={importInputRef}
      type="file"
      accept="application/json,.json"
      className="hidden"
      onChange={(event) => {
       const [file] = Array.from(event.target.files ?? []);
       if (file) void handleImportFile(file);
      }}
     />

     {/* The PDF side draws the header itself, with its own actions in it. */}
     {isPdfView ? null : renderHeader()}

     {metadataOpen ? (
      <NoteLibraryMetadataDialog note={note} open onOpenChange={setMetadataOpen} hideTrigger />
     ) : null}

     <NoteEditorDeleteDialog
      noteTitle={note.title}
      showDeleteConfirm={showDeleteConfirm}
      setShowDeleteConfirm={setShowDeleteConfirm}
      isDeleting={isDeleting}
      isImporting={isImporting}
      handleDelete={handleDelete}
     />

     {isPdfView && !isSplitView ? (
      <div className="min-h-0 flex-1 overflow-hidden">
       <NotePdfPanel notePdf={notePdf} renderHeader={renderHeader} />
      </div>
     ) : isSplitView ? (
      <div className="min-h-0 flex-1 overflow-hidden">
       <SplitViewEditor
        key={`split-${importVersion}`}
        leadingPane={
         isPdfView ? <NotePdfPanel notePdf={notePdf} renderHeader={renderHeader} /> : undefined
        }
        noteId={noteId}
        noteContent={noteContent}
        readingContent={readingContent}
        onNoteChange={handleChange}
        onReadingChange={handleReadingChange}
        readOnly={isReadOnlyMode || isImporting}
        toolbarVisible={isToolbarVisible}
       />
      </div>
     ) : (
      <div className="note-editor-scroll" data-flat="">
       <Editor
        key={`note-${importVersion}`}
        initialContent={noteContent}
        onChange={handleChange}
        readOnly={isReadOnlyMode || isImporting}
        toolbarVisible={isToolbarVisible}
       />
      </div>
     )}
    </>
   )}
  </div>
 );
}
