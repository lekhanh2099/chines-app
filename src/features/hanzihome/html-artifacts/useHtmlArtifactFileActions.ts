"use client";

import { useState } from "react";
import { toast } from "sonner";

import type { Nullable } from "./components/HtmlArtifactEditor";
import { getHtmlArtifactApiErrorMessage } from "./html-artifact-display-utils";
import { readHtmlImportFile } from "./html-artifact-import";
import type { HtmlArtifact } from "./html-artifact.schema";
import type { useHtmlArtifactRuntimeStateSave } from "./useHtmlArtifactRuntimeStateSave";
import type { useHtmlArtifactSave } from "./useHtmlArtifactSave";

/** Importing files, replacing the open file's HTML from a file, and resetting its progress. */
export function useHtmlArtifactFileActions({
 selectedArtifact,
 updateMutation,
 resetRuntimeState,
 onContentReplaced,
}: {
 selectedArtifact: Nullable<HtmlArtifact>;
 updateMutation: ReturnType<typeof useHtmlArtifactSave>["updateMutation"];
 resetRuntimeState: ReturnType<typeof useHtmlArtifactRuntimeStateSave>["resetRuntimeState"];
 onContentReplaced: () => void;
}) {
 /** Files to import; null while the import dialog is closed. */
 const [importFiles, setImportFiles] = useState<Nullable<File[]>>(null);
 const [importDialogKey, setImportDialogKey] = useState(0);
 const [isResetOpen, setIsResetOpen] = useState(false);
 const [isResetting, setIsResetting] = useState(false);
 /** Bumped to reload the page in the frame once its progress is cleared. */
 const [frameVersion, setFrameVersion] = useState(0);

 const openImport = (files: File[]) => {
  setImportDialogKey((key) => key + 1);
  setImportFiles(files);
 };

 const closeImport = () => setImportFiles(null);

 const replaceFromFile = async (file: File) => {
  if (!selectedArtifact) return;
  const candidate = await readHtmlImportFile(file, selectedArtifact.id);
  if (candidate.problem) {
   toast.error(candidate.problem);
   return;
  }
  try {
   await updateMutation.mutateAsync({
    artifactId: selectedArtifact.id,
    input: { html: candidate.html },
   });
   onContentReplaced();
   toast.success(`Đã thay nội dung bằng ${file.name}`);
  } catch (error) {
   toast.error(getHtmlArtifactApiErrorMessage(error, "Không thay được nội dung tệp"));
  }
 };

 const confirmResetProgress = async () => {
  if (!selectedArtifact) return;
  setIsResetting(true);
  try {
   await resetRuntimeState(selectedArtifact.id);
   setFrameVersion((version) => version + 1);
   setIsResetOpen(false);
   toast.success("Đã đặt lại tiến độ");
  } catch {
   toast.error("Không đặt lại được tiến độ");
  } finally {
   setIsResetting(false);
  }
 };

 return {
  closeImport,
  confirmResetProgress,
  frameVersion,
  importDialogKey,
  importFiles,
  isResetOpen,
  isResetting,
  openImport,
  replaceFromFile,
  setIsResetOpen,
 };
}
