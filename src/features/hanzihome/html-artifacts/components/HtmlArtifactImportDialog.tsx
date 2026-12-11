"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { AlertCircle, CheckCircle2, Upload, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Input } from "@/components/ui/forms/input";
import { Label } from "@/components/ui/forms/label";
import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import {
 Dialog,
 DialogBody,
 DialogContent,
 DialogDescription,
 DialogFooter,
 DialogHeader,
 DialogTitle,
} from "@/components/ui/overlays/dialog";
import { cn } from "@/lib/utils";
import { getHtmlArtifactApiErrorMessage } from "../html-artifact-display-utils";
import {
 formatImportFileSize,
 readHtmlImportFiles,
 type HtmlImportCandidate,
} from "../html-artifact-import";
import {
 htmlArtifactTypeSchema,
 type HtmlArtifact,
 type HtmlArtifactFolder,
 type HtmlArtifactType,
} from "../html-artifact.schema";
import { useCreateHtmlArtifactMutation } from "../useHtmlArtifacts";
import { artifactTypeLabels, type Nullable } from "./HtmlArtifactEditor";

const noFolderValue = "__none__";
const htmlFileAccept = ".html,.htm,.xhtml,text/html";

/**
 * Turns dropped or picked HTML files into saved files: each one becomes its own file,
 * named from its <title>, with its own synced progress.
 */
export function HtmlArtifactImportDialog({
 initialFiles,
 defaultFolderId,
 folders,
 onOpenChange,
 onImported,
}: {
 /** Files dropped on the page before the dialog opened. Mount the dialog afresh to open it. */
 initialFiles: File[];
 defaultFolderId: Nullable<string>;
 folders: HtmlArtifactFolder[];
 onOpenChange: (open: boolean) => void;
 onImported: (firstArtifactId: string) => void;
}) {
 const createMutation = useCreateHtmlArtifactMutation();
 const fileInputRef = useRef<HTMLInputElement>(null);
 const [candidates, setCandidates] = useState<HtmlImportCandidate[]>([]);
 const [folderId, setFolderId] = useState<Nullable<string>>(defaultFolderId);
 const [artifactType, setArtifactType] = useState<HtmlArtifactType>("practice_page");
 const [isDragOver, setIsDragOver] = useState(false);
 const [isImporting, setIsImporting] = useState(false);

 const addFiles = async (files: File[]) => {
  const read = await readHtmlImportFiles(files);
  setCandidates((current) => [...current, ...read]);
 };

 useEffect(() => {
  if (initialFiles.length === 0) return;
  let ignore = false;
  void readHtmlImportFiles(initialFiles).then((read) => {
   if (!ignore) setCandidates(read);
  });
  return () => {
   ignore = true;
  };
 }, [initialFiles]);

 const importable = candidates.filter((candidate) => candidate.problem === null);

 const updateTitle = (key: string, title: string) =>
  setCandidates((current) =>
   current.map((candidate) => (candidate.key === key ? { ...candidate, title } : candidate)),
  );
 const removeCandidate = (key: string) =>
  setCandidates((current) => current.filter((candidate) => candidate.key !== key));

 const handleDrop = (event: DragEvent<HTMLDivElement>) => {
  event.preventDefault();
  setIsDragOver(false);
  void addFiles(Array.from(event.dataTransfer.files));
 };

 const submit = async () => {
  if (importable.length === 0) return;
  setIsImporting(true);
  const created: HtmlArtifact[] = [];
  const createdKeys = new Set<string>();
  try {
   for (const candidate of importable) {
    created.push(
     await createMutation.mutateAsync({
      title: candidate.title.trim() || candidate.fileName,
      folderId,
      artifactType,
      tags: [],
      html: candidate.html,
     }),
    );
    createdKeys.add(candidate.key);
   }
   toast.success(`Đã nhập ${created.length} tệp HTML`);
   onOpenChange(false);
  } catch (error) {
   toast.error(
    getHtmlArtifactApiErrorMessage(
     error,
     created.length > 0
      ? `Đã nhập ${created.length} tệp, các tệp còn lại bị lỗi`
      : "Không nhập được tệp HTML",
    ),
   );
   setCandidates((current) => current.filter((candidate) => !createdKeys.has(candidate.key)));
  } finally {
   setIsImporting(false);
   const first = created[0];
   if (first) onImported(first.id);
  }
 };

 return (
  <Dialog open onOpenChange={(open) => !isImporting && onOpenChange(open)}>
   <DialogContent size="md" closeLabel="Đóng">
    <DialogHeader>
     <DialogTitle icon={<Upload />}>Nhập file HTML</DialogTitle>
     <DialogDescription>
      Mỗi file thành một tệp riêng, có tiến độ làm bài riêng và đồng bộ giữa các thiết bị.
     </DialogDescription>
    </DialogHeader>
    <DialogBody>
     <div
      onDragOver={(event) => {
       event.preventDefault();
       setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={cn(
       "grid justify-items-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
       isDragOver ? "border-primary bg-accent-subtle" : "border-border-strong bg-bg-subtle",
      )}
     >
      <Upload className="size-7 text-accent-text" aria-hidden="true" />
      <Typography variant="label" weight="bold">
       Kéo thả file vào đây
      </Typography>
      <Button
       type="button"
       variant="outline"
       size="toolbar"
       onClick={() => fileInputRef.current?.click()}
      >
       Chọn file
      </Button>
      <Typography variant="caption" tone="muted">
       .html, .htm · tối đa khoảng 2 MB mỗi file · chọn được nhiều file
      </Typography>
      <Input
       ref={fileInputRef}
       type="file"
       accept={htmlFileAccept}
       multiple
       className="hidden"
       tabIndex={-1}
       aria-hidden="true"
       onChange={(event) => {
        void addFiles(Array.from(event.target.files ?? []));
        event.target.value = "";
       }}
      />
     </div>

     {candidates.length > 0 ? (
      <ul className="grid gap-1.5" aria-label="File sẽ nhập">
       {candidates.map((candidate) => (
        <li
         key={candidate.key}
         className={cn(
          "flex min-w-0 items-center gap-2.5 rounded-lg border px-3 py-2",
          candidate.problem
           ? "border-danger/30 bg-danger-subtle"
           : "border-border-default bg-bg-elevated",
         )}
        >
         {candidate.problem ? (
          <AlertCircle className="size-4 shrink-0 text-danger-text" aria-hidden="true" />
         ) : (
          <CheckCircle2 className="size-4 shrink-0 text-success-text" aria-hidden="true" />
         )}
         <div className="grid min-w-0 flex-1 gap-0.5">
          {candidate.problem ? (
           <Typography variant="label" weight="bold" clamp="one">
            {candidate.fileName}
           </Typography>
          ) : (
           <Input
            value={candidate.title}
            aria-label={`Tên tệp cho ${candidate.fileName}`}
            onChange={(event) => updateTitle(candidate.key, event.target.value)}
           />
          )}
          <Typography variant="caption" tone={candidate.problem ? "danger" : "muted"} clamp="one">
           {candidate.problem ??
            `${candidate.fileName} · ${formatImportFileSize(candidate.sizeBytes)}`}
          </Typography>
         </div>
         <Button
          type="button"
          variant="ghost"
          size="icon-toolbar"
          aria-label={`Bỏ ${candidate.fileName}`}
          onClick={() => removeCandidate(candidate.key)}
         >
          <X />
         </Button>
        </li>
       ))}
      </ul>
     ) : null}

     <div className="grid gap-3 sm:grid-cols-2">
      <div className="grid gap-1.5">
       <Label htmlFor="html-import-folder">Thư mục</Label>
       <Select
        value={folderId ?? noFolderValue}
        onValueChange={(value) => setFolderId(value === noFolderValue ? null : value)}
       >
        <SelectTrigger id="html-import-folder" width="full">
         <SelectValue placeholder="Chọn thư mục" />
        </SelectTrigger>
        <SelectContent align="start">
         <SelectGroup>
          <SelectItem value={noFolderValue}>Chưa phân loại</SelectItem>
          {folders.map((folder) => (
           <SelectItem key={folder.id} value={folder.id}>
            {folder.name}
           </SelectItem>
          ))}
         </SelectGroup>
        </SelectContent>
       </Select>
      </div>
      <div className="grid gap-1.5">
       <Label htmlFor="html-import-type">Loại</Label>
       <Select
        value={artifactType}
        onValueChange={(value) => {
         const parsed = htmlArtifactTypeSchema.safeParse(value);
         if (parsed.success) setArtifactType(parsed.data);
        }}
       >
        <SelectTrigger id="html-import-type" width="full">
         <SelectValue placeholder="Chọn loại" />
        </SelectTrigger>
        <SelectContent align="start">
         <SelectGroup>
          {htmlArtifactTypeSchema.options.map((type) => (
           <SelectItem key={type} value={type}>
            {artifactTypeLabels[type]}
           </SelectItem>
          ))}
         </SelectGroup>
        </SelectContent>
       </Select>
      </div>
     </div>
    </DialogBody>
    <DialogFooter>
     <Button
      type="button"
      variant="outline"
      disabled={isImporting}
      onClick={() => onOpenChange(false)}
     >
      Huỷ
     </Button>
     <Button
      type="button"
      disabled={importable.length === 0 || isImporting}
      onClick={() => void submit()}
     >
      {isImporting
       ? "Đang nhập…"
       : importable.length > 0
         ? `Nhập ${importable.length} tệp`
         : "Nhập"}
     </Button>
    </DialogFooter>
   </DialogContent>
  </Dialog>
 );
}
