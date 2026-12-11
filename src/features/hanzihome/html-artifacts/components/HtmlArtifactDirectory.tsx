"use client";

import type { DragEvent, KeyboardEvent, MouseEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import {
 ArrowLeft,
 ArrowRight,
 Copy,
 FileCode2,
 FolderPlus,
 Pencil,
 Plus,
 Search,
 Trash2,
 Upload,
} from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { Input } from "@/components/ui/forms/input";
import { Typography } from "@/components/ui/display/typography";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { cn } from "@/lib/utils";
import { formatHtmlArtifactDate as formatDate } from "../html-artifact-display-utils";
import {
 buildFolderTree,
 getFolderCount,
 type FolderFilter,
 type FolderTreeNode,
} from "../html-artifact-page-utils";
import type {
 HtmlArtifactFolder,
 HtmlArtifactFolderColor,
 HtmlArtifactSummary,
} from "../html-artifact.schema";
import type { useHtmlArtifactSummariesQuery } from "../useHtmlArtifacts";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { artifactTypeLabels, type Nullable } from "./HtmlArtifactEditor";

const folderDotClasses: Record<HtmlArtifactFolderColor, string> = {
 blue: "bg-info",
 purple: "bg-purple",
 green: "bg-success",
 orange: "bg-warning",
 rose: "bg-danger",
 slate: "bg-text-muted",
};

const DragItemSchema = z.discriminatedUnion("type", [
 z.object({ type: z.literal("artifact"), id: z.string() }),
 z.object({ type: z.literal("folder"), id: z.string() }),
]);
export type DragItem = z.infer<typeof DragItemSchema>;

export const MoveDirectionSchema = z.enum(["up", "down"]);
export type MoveDirection = z.infer<typeof MoveDirectionSchema>;

export function useHtmlArtifactsDesktopShell() {
 const [isDesktopShell, setIsDesktopShell] = useState(false);
 useEffect(() => {
  const query = window.matchMedia("(min-width: 1280px)");
  const updateShell = () => setIsDesktopShell(query.matches);
  updateShell();
  query.addEventListener("change", updateShell);
  return () => query.removeEventListener("change", updateShell);
 }, []);
 return isDesktopShell;
}

type FolderChipEntry = {
 folder: HtmlArtifactFolder;
 label: string;
 siblingIds: string[];
};

/** Folders in tree order, each labelled with its parents, for a flat row of chips. */
function flattenFolderTree(nodes: FolderTreeNode[], parentLabel = ""): FolderChipEntry[] {
 const siblingIds = nodes
  .slice()
  .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
  .map((node) => node.id);
 return nodes.flatMap((node) => {
  const label = parentLabel ? `${parentLabel} / ${node.name}` : node.name;
  return [{ folder: node, label, siblingIds }, ...flattenFolderTree(node.children, label)];
 });
}

function hasDraggedFiles(event: DragEvent<HTMLElement>) {
 return Array.from(event.dataTransfer.types).includes("Files");
}

export function DirectoryPane({
 activeFolderId,
 artifacts,
 folders,
 filteredArtifacts,
 dragItem,
 isLoading,
 error,
 searchQuery,
 selectedId,
 isFolderMutating,
 onCreateArtifact,
 onCreateFolder,
 onCopyArtifactLink,
 onDeleteArtifact,
 onDeleteActiveFolder,
 onDragEnd,
 onDragStart,
 onDropOnFolder,
 onEditArtifact,
 onImportFiles,
 onSearchChange,
 onSelectArtifact,
 onSelectFolder,
 onReorderFolder,
}: {
 activeFolderId: FolderFilter;
 artifacts: HtmlArtifactSummary[];
 folders: HtmlArtifactFolder[];
 filteredArtifacts: HtmlArtifactSummary[];
 dragItem: Nullable<DragItem>;
 isLoading: boolean;
 error: ReturnType<typeof useHtmlArtifactSummariesQuery>["error"];
 searchQuery: string;
 selectedId: Nullable<string>;
 isFolderMutating: boolean;
 onCreateArtifact: () => void;
 onCreateFolder: () => void;
 onCopyArtifactLink: (artifactId: string) => void;
 onDeleteArtifact: (artifact: HtmlArtifactSummary) => void;
 onDeleteActiveFolder: () => void;
 onDragEnd: () => void;
 onDragStart: (item: DragItem) => void;
 onDropOnFolder: (folderId: Nullable<string>) => void;
 onEditArtifact: (artifactId: string) => void;
 /** Opens the import dialog, with the files dropped on the list if any. */
 onImportFiles: (files: File[]) => void;
 onSearchChange: (value: string) => void;
 onSelectArtifact: (id: string) => void;
 onSelectFolder: (folderId: FolderFilter) => void;
 onReorderFolder: (folderId: string, direction: MoveDirection) => void;
}) {
 const folderChips = useMemo(() => flattenFolderTree(buildFolderTree(folders)), [folders]);
 const activeFolderChip = folderChips.find((chip) => chip.folder.id === activeFolderId) ?? null;
 const activeSiblingIndex = activeFolderChip
  ? activeFolderChip.siblingIds.indexOf(activeFolderChip.folder.id)
  : -1;
 const [isFileDragOver, setIsFileDragOver] = useState(false);

 return (
  <aside
   aria-label="Tệp HTML"
   className={cn(
    "relative flex h-full min-h-0 flex-col overflow-hidden bg-bg-card",
    isFileDragOver && "bg-accent-subtle",
   )}
   onDragOver={(event) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    setIsFileDragOver(true);
   }}
   onDragLeave={(event) => {
    if (
     event.currentTarget.contains(event.relatedTarget instanceof Node ? event.relatedTarget : null)
    )
     return;
    setIsFileDragOver(false);
   }}
   onDrop={(event) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    setIsFileDragOver(false);
    onImportFiles(Array.from(event.dataTransfer.files));
   }}
  >
   <div className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-3">
    <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
     <Typography as="h2" variant="cardTitle" weight="black">
      Tệp
     </Typography>
     <Typography as="span" variant="caption" tone="muted">
      {artifacts.length}
     </Typography>
    </div>
    <Button type="button" variant="outline" size="toolbar" onClick={() => onImportFiles([])}>
     <Upload data-icon="inline-start" />
     Nhập file
    </Button>
    <Button type="button" size="toolbar" onClick={onCreateArtifact}>
     <Plus data-icon="inline-start" />
     Mới
    </Button>
   </div>
   <div className="shrink-0 px-3 pb-2">
    <div className="relative">
     <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
     <Input
      value={searchQuery}
      onChange={(event) => onSearchChange(event.target.value)}
      aria-label="Tìm tệp HTML"
      placeholder="Tìm tệp"
      adornment="start"
     />
    </div>
   </div>
   <div className="grid shrink-0 gap-2 border-b border-border-default px-3 pb-3">
    <div
     role="group"
     aria-label="Thư mục"
     className="flex gap-1.5 max-xl:overflow-x-auto max-xl:pb-1 xl:flex-wrap scrollbar-soft"
    >
     <FolderChip
      active={activeFolderId === "all"}
      count={getFolderCount(artifacts, "all")}
      label="Tất cả"
      dragItem={dragItem}
      onClick={() => onSelectFolder("all")}
      onDrop={() => onDropOnFolder(null)}
     />
     <FolderChip
      active={activeFolderId === "unfiled"}
      acceptsFolderDrop={false}
      count={getFolderCount(artifacts, "unfiled")}
      label="Chưa phân loại"
      dragItem={dragItem}
      onClick={() => onSelectFolder("unfiled")}
      onDrop={() => onDropOnFolder(null)}
     />
     {folderChips.map(({ folder, label }) => (
      <FolderChip
       key={folder.id}
       active={activeFolderId === folder.id}
       color={folder.color}
       count={getFolderCount(artifacts, folder.id)}
       label={label}
       dragItem={dragItem}
       folderId={folder.id}
       onDragEnd={onDragEnd}
       onDragStart={onDragStart}
       onClick={() => onSelectFolder(folder.id)}
       onDrop={() => onDropOnFolder(folder.id)}
      />
     ))}
     <Chip
      variant="outline"
      size="sm"
      className="shrink-0"
      disabled={isFolderMutating}
      onClick={onCreateFolder}
     >
      <FolderPlus aria-hidden="true" />
      Thư mục
     </Chip>
    </div>
    {activeFolderChip ? (
     <div className="flex min-w-0 items-center gap-1">
      <Typography variant="caption" tone="muted" clamp="one" className="min-w-0 flex-1">
       {`Thư mục: ${activeFolderChip.label}`}
      </Typography>
      <Button
       type="button"
       variant="ghost"
       size="icon-toolbar"
       aria-label={`Đưa ${activeFolderChip.label} lên trước`}
       disabled={isFolderMutating || activeSiblingIndex <= 0}
       onClick={() => onReorderFolder(activeFolderChip.folder.id, "up")}
      >
       <ArrowLeft />
      </Button>
      <Button
       type="button"
       variant="ghost"
       size="icon-toolbar"
       aria-label={`Đưa ${activeFolderChip.label} ra sau`}
       disabled={isFolderMutating || activeSiblingIndex >= activeFolderChip.siblingIds.length - 1}
       onClick={() => onReorderFolder(activeFolderChip.folder.id, "down")}
      >
       <ArrowRight />
      </Button>
      <Button
       type="button"
       variant="ghost"
       size="icon-toolbar"
       aria-label={`Xoá thư mục ${activeFolderChip.label}`}
       disabled={isFolderMutating}
       onClick={onDeleteActiveFolder}
      >
       <Trash2 />
      </Button>
     </div>
    ) : null}
   </div>
   <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2 scrollbar-soft">
    {isLoading && <AppLoading variant="section" label="Đang tải danh sách tệp HTML" />}
    {Boolean(error) && (
     <Typography role="alert" variant="label" tone="danger" className="px-2">
      Không tải được tệp HTML.
     </Typography>
    )}
    {!isLoading && !error && filteredArtifacts.length === 0 && (
     <Typography variant="label" tone="muted" className="px-2 py-3">
      {searchQuery.trim() ? "Không có tệp nào khớp." : "Thư mục này chưa có tệp."}
     </Typography>
    )}
    {filteredArtifacts.length > 0 && (
     <ul className="grid gap-1">
      {filteredArtifacts.map((artifact) => (
       <li key={artifact.id}>
        <ArtifactListButton
         artifact={artifact}
         active={artifact.id === selectedId}
         onCopyLink={() => onCopyArtifactLink(artifact.id)}
         onDelete={() => onDeleteArtifact(artifact)}
         onDragEnd={onDragEnd}
         onDragStart={onDragStart}
         onEdit={() => onEditArtifact(artifact.id)}
         onClick={() => onSelectArtifact(artifact.id)}
        />
       </li>
      ))}
     </ul>
    )}
   </div>
   <div className="hidden shrink-0 p-2 [@media(hover:hover)_and_(pointer:fine)]:block">
    <Typography
     as="p"
     variant="caption"
     tone="muted"
     align="center"
     className="rounded-lg border border-dashed border-border-strong px-3 py-2.5"
    >
     Kéo thả file .html vào đây để nhập (được nhiều file một lúc)
    </Typography>
   </div>
  </aside>
 );
}

function FolderChip({
 acceptsFolderDrop = true,
 active,
 color,
 count,
 dragItem,
 folderId,
 label,
 onClick,
 onDragEnd,
 onDragStart,
 onDrop,
}: {
 acceptsFolderDrop?: boolean;
 active: boolean;
 color?: HtmlArtifactFolderColor;
 count: number;
 dragItem: Nullable<DragItem>;
 folderId?: string;
 label: string;
 onClick: () => void;
 onDragEnd?: () => void;
 onDragStart?: (item: DragItem) => void;
 onDrop: () => void;
}) {
 const isCoarsePointer = useCoarsePointer();
 const [isDragOver, setIsDragOver] = useState(false);
 const canDrop =
  dragItem?.type === "artifact" ||
  (dragItem?.type === "folder" && acceptsFolderDrop && dragItem.id !== folderId);
 return (
  <Chip
   variant={isDragOver ? "info" : active ? "accent" : "outline"}
   size="sm"
   pressed={active}
   className="shrink-0"
   draggable={Boolean(folderId) && !isCoarsePointer}
   onDragStart={() => {
    if (folderId) onDragStart?.({ type: "folder", id: folderId });
   }}
   onDragEnd={onDragEnd}
   onDragOver={(event) => {
    if (!canDrop) return;
    event.preventDefault();
    setIsDragOver(true);
   }}
   onDragLeave={() => setIsDragOver(false)}
   onDrop={(event) => {
    setIsDragOver(false);
    if (!canDrop) return;
    event.preventDefault();
    event.stopPropagation();
    onDrop();
   }}
   onClick={onClick}
  >
   {color ? (
    <span aria-hidden="true" className={cn("size-2 rounded-full", folderDotClasses[color])} />
   ) : null}
   {label}
   <span className="tabular-nums opacity-70">{count}</span>
  </Chip>
 );
}

function ArtifactListButton({
 artifact,
 active,
 onCopyLink,
 onDelete,
 onDragEnd,
 onDragStart,
 onEdit,
 onClick,
}: {
 artifact: HtmlArtifactSummary;
 active: boolean;
 onCopyLink: () => void;
 onDelete: () => void;
 onDragEnd: () => void;
 onDragStart: (item: DragItem) => void;
 onEdit: () => void;
 onClick: () => void;
}) {
 const isCoarsePointer = useCoarsePointer();
 const stopAction = (action: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
  event.stopPropagation();
  action();
 };
 return (
  <div
   role="button"
   tabIndex={0}
   aria-current={active ? "true" : undefined}
   draggable={!isCoarsePointer}
   onDragStart={() => onDragStart({ type: "artifact", id: artifact.id })}
   onDragEnd={onDragEnd}
   onClick={onClick}
   onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onClick();
   }}
   className={cn(
    "group relative flex min-h-12 min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border py-2 pl-2.5 pr-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    active
     ? "app-active-item"
     : "border-transparent text-text-primary hover:border-border-default hover:bg-bg-subtle",
   )}
  >
   <FileCode2
    aria-hidden="true"
    className={cn("size-4 shrink-0", active ? "text-accent-text" : "text-text-muted")}
   />
   <span className="grid min-w-0 flex-1 gap-0.5">
    <Typography as="span" variant="label" weight="bold" clamp="one">
     {artifact.title}
    </Typography>
    <Typography as="span" variant="caption" tone="muted" clamp="one">
     {`${artifactTypeLabels[artifact.artifactType]} · ${formatDate(artifact.updatedAt)}`}
    </Typography>
   </span>
   <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:hidden">
    <ArtifactCardAction icon={Pencil} label="Chỉnh thông tin" onClick={stopAction(onEdit)} />
    <ArtifactCardAction icon={Copy} label="Copy link" onClick={stopAction(onCopyLink)} />
    <ArtifactCardAction icon={Trash2} label="Xóa tệp" onClick={stopAction(onDelete)} />
   </div>
  </div>
 );
}

function ArtifactCardAction({
 icon: Icon,
 label,
 onClick,
}: {
 icon: typeof Pencil;
 label: string;
 onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
 return (
  <Button
   type="button"
   aria-label={label}
   title={label}
   variant="ghost"
   size="icon-toolbar"
   onClick={onClick}
  >
   <Icon />
  </Button>
 );
}
