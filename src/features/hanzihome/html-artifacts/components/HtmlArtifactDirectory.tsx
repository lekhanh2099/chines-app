"use client";

import { useEffect, useMemo, useState, type DragEvent, type ReactNode } from "react";
import {
 ArrowLeft,
 ArrowRight,
 ChevronDown,
 ChevronUp,
 Copy,
 Ellipsis,
 FileCode2,
 Folder,
 FolderPlus,
 Inbox,
 Layers,
 Pencil,
 Plus,
 Search,
 Trash2,
 Upload,
} from "lucide-react";
import { z } from "zod";

import {
 SidePanelCount,
 SidePanelFrame,
 SidePanelGroup,
 SidePanelMiniDivider,
 SidePanelMiniItem,
 SidePanelRow,
 SidePanelSheet,
} from "@/components/layout/workspace/side-panel";
import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { Input } from "@/components/ui/forms/input";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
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

type FolderEntry = {
 folder: HtmlArtifactFolder;
 /** The folder's name after its parents' names. */
 label: string;
 depth: number;
 siblingIds: string[];
};

/** Folders in tree order: indented rows in the panel, chips with their full path in the sheet. */
function flattenFolderTree(nodes: FolderTreeNode[], parentLabel = "", depth = 0): FolderEntry[] {
 const siblingIds = nodes
  .slice()
  .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
  .map((node) => node.id);
 return nodes.flatMap((node) => {
  const label = parentLabel ? `${parentLabel} / ${node.name}` : node.name;
  return [
   { folder: node, label, depth, siblingIds },
   ...flattenFolderTree(node.children, label, depth + 1),
  ];
 });
}

function hasDraggedFiles(event: DragEvent<HTMLElement>) {
 return Array.from(event.dataTransfer.types).includes("Files");
}

type DirectoryProps = {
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
 onDeleteFolder: (folderId: string) => void;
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
};

const PANEL_LABEL = "Tệp HTML";

/** Desktop: folders and files as rows beside the preview, or icons at mini size. */
export function DirectorySidePanel({
 isMini,
 onMiniChange,
 ...props
}: DirectoryProps & { isMini: boolean; onMiniChange: (mini: boolean) => void }) {
 return (
  <FileDropZone onImportFiles={props.onImportFiles}>
   <SidePanelFrame
    label={PANEL_LABEL}
    count={props.artifacts.length}
    isMini={isMini}
    onMiniChange={onMiniChange}
    atEnd
    activeKey={props.selectedId ?? undefined}
    // The resizable layout owns the width.
    className="flex h-full w-full"
    toolbar={<DirectorySearch {...props} />}
    footer={<DirectoryActions {...props} />}
    miniFooter={
     <SidePanelMiniItem label="Tệp mới" tooltipSide="left" onClick={props.onCreateArtifact}>
      <Plus />
     </SidePanelMiniItem>
    }
    mini={<DirectoryMiniItems {...props} onExpand={() => onMiniChange(false)} />}
   >
    <FolderRows {...props} />
    <SidePanelGroup label="Tệp">
     <ArtifactRows {...props} />
    </SidePanelGroup>
    <div className="hidden pt-3 [@media(hover:hover)_and_(pointer:fine)]:block">
     <Typography
      as="p"
      variant="caption"
      tone="muted"
      align="center"
      className="rounded-lg border border-dashed border-border-default px-3 py-2.5"
     >
      Kéo thả file .html vào đây để nhập (được nhiều file một lúc)
     </Typography>
    </div>
   </SidePanelFrame>
  </FileDropZone>
 );
}

/** Narrow screens: the files first, with the folders as one row of chips above them. */
export function DirectorySheet({
 open,
 onOpenChange,
 ...props
}: DirectoryProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
 return (
  <SidePanelSheet
   open={open}
   onOpenChange={onOpenChange}
   label={PANEL_LABEL}
   count={props.artifacts.length}
   activeKey={props.selectedId ?? undefined}
   toolbar={
    <>
     <DirectorySearch {...props} />
     <FolderChips {...props} />
    </>
   }
   footer={<DirectoryActions {...props} />}
  >
   <ArtifactRows {...props} />
  </SidePanelSheet>
 );
}

function FileDropZone({
 onImportFiles,
 children,
}: Pick<DirectoryProps, "onImportFiles"> & { children: ReactNode }) {
 const [isFileDragOver, setIsFileDragOver] = useState(false);

 return (
  <div
   className={cn("h-full min-h-0", isFileDragOver ? "bg-accent-subtle" : "bg-bg-primary")}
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
   {children}
  </div>
 );
}

function DirectorySearch({
 searchQuery,
 onSearchChange,
}: Pick<DirectoryProps, "searchQuery" | "onSearchChange">) {
 return (
  <div className="relative">
   <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
   <Input
    type="search"
    value={searchQuery}
    onChange={(event) => onSearchChange(event.target.value)}
    aria-label="Tìm tệp HTML"
    placeholder="Tìm tệp"
    density="compact"
    adornment="start"
    autoComplete="off"
   />
  </div>
 );
}

function DirectoryActions({
 onCreateArtifact,
 onImportFiles,
}: Pick<DirectoryProps, "onCreateArtifact" | "onImportFiles">) {
 return (
  <>
   <Button type="button" size="touch" className="flex-1" onClick={onCreateArtifact}>
    <Plus data-icon="inline-start" />
    Mới
   </Button>
   <Button
    type="button"
    variant="outline"
    size="touch"
    className="flex-1"
    onClick={() => onImportFiles([])}
   >
    <Upload data-icon="inline-start" />
    Nhập
   </Button>
  </>
 );
}

function useFolderEntries(folders: HtmlArtifactFolder[]) {
 return useMemo(() => flattenFolderTree(buildFolderTree(folders)), [folders]);
}

/** Dragging a file or folder onto a folder row or chip. */
function useFolderDrop({
 acceptsFolderDrop,
 dragItem,
 folderId,
 onDrop,
}: {
 acceptsFolderDrop: boolean;
 dragItem: Nullable<DragItem>;
 folderId?: string;
 onDrop: () => void;
}) {
 const [isDragOver, setIsDragOver] = useState(false);
 const canDrop =
  dragItem?.type === "artifact" ||
  (dragItem?.type === "folder" && acceptsFolderDrop && dragItem.id !== folderId);

 return {
  isDragOver,
  dropProps: {
   onDragOver: (event: DragEvent<HTMLElement>) => {
    if (!canDrop) return;
    event.preventDefault();
    setIsDragOver(true);
   },
   onDragLeave: () => setIsDragOver(false),
   onDrop: (event: DragEvent<HTMLElement>) => {
    setIsDragOver(false);
    if (!canDrop) return;
    event.preventDefault();
    event.stopPropagation();
    onDrop();
   },
  },
 };
}

function FolderRows({
 activeFolderId,
 artifacts,
 folders,
 dragItem,
 isFolderMutating,
 onCreateFolder,
 onDeleteFolder,
 onDragEnd,
 onDragStart,
 onDropOnFolder,
 onSelectFolder,
 onReorderFolder,
}: DirectoryProps) {
 const entries = useFolderEntries(folders);

 return (
  <SidePanelGroup
   label="Thư mục"
   action={
    <Button
     type="button"
     variant="ghost"
     size="icon-toolbar"
     aria-label="Tạo thư mục"
     title="Tạo thư mục"
     disabled={isFolderMutating}
     onClick={onCreateFolder}
    >
     <FolderPlus />
    </Button>
   }
  >
   <FolderRow
    icon={<Layers />}
    active={activeFolderId === "all"}
    count={getFolderCount(artifacts, "all")}
    label="Tất cả"
    dragItem={dragItem}
    onClick={() => onSelectFolder("all")}
    onDrop={() => onDropOnFolder(null)}
   />
   <FolderRow
    icon={<Inbox />}
    active={activeFolderId === "unfiled"}
    acceptsFolderDrop={false}
    count={getFolderCount(artifacts, "unfiled")}
    label="Chưa phân loại"
    dragItem={dragItem}
    onClick={() => onSelectFolder("unfiled")}
    onDrop={() => onDropOnFolder(null)}
   />
   {entries.map(({ folder, depth, siblingIds }) => {
    const siblingIndex = siblingIds.indexOf(folder.id);
    return (
     <div
      key={folder.id}
      className="flex min-w-0 items-center gap-0.5"
      style={{ paddingInlineStart: `${depth * 0.875}rem` }}
     >
      <FolderRow
       icon={<span className={cn("size-2 rounded-full", folderDotClasses[folder.color])} />}
       active={activeFolderId === folder.id}
       count={getFolderCount(artifacts, folder.id)}
       label={folder.name}
       dragItem={dragItem}
       folderId={folder.id}
       onDragEnd={onDragEnd}
       onDragStart={onDragStart}
       onClick={() => onSelectFolder(folder.id)}
       onDrop={() => onDropOnFolder(folder.id)}
      />
      <RowMenu label={`Tùy chọn thư mục ${folder.name}`}>
       <DropdownMenuItem
        disabled={isFolderMutating || siblingIndex <= 0}
        onSelect={() => onReorderFolder(folder.id, "up")}
       >
        <ChevronUp /> Đưa lên
       </DropdownMenuItem>
       <DropdownMenuItem
        disabled={isFolderMutating || siblingIndex >= siblingIds.length - 1}
        onSelect={() => onReorderFolder(folder.id, "down")}
       >
        <ChevronDown /> Đưa xuống
       </DropdownMenuItem>
       <DropdownMenuSeparator />
       <DropdownMenuItem
        tone="destructive"
        disabled={isFolderMutating}
        onSelect={() => onDeleteFolder(folder.id)}
       >
        <Trash2 /> Xóa thư mục
       </DropdownMenuItem>
      </RowMenu>
     </div>
    );
   })}
  </SidePanelGroup>
 );
}

function FolderRow({
 acceptsFolderDrop = true,
 active,
 count,
 dragItem,
 folderId,
 icon,
 label,
 onClick,
 onDragEnd,
 onDragStart,
 onDrop,
}: {
 acceptsFolderDrop?: boolean;
 active: boolean;
 count: number;
 dragItem: Nullable<DragItem>;
 folderId?: string;
 icon: ReactNode;
 label: string;
 onClick: () => void;
 onDragEnd?: () => void;
 onDragStart?: (item: DragItem) => void;
 onDrop: () => void;
}) {
 const isCoarsePointer = useCoarsePointer();
 const { isDragOver, dropProps } = useFolderDrop({ acceptsFolderDrop, dragItem, folderId, onDrop });

 return (
  <SidePanelRow
   leading={icon}
   trailing={<SidePanelCount>{count}</SidePanelCount>}
   active={active}
   aria-pressed={active}
   title={label}
   className={cn("flex-1", isDragOver && "bg-accent-subtle")}
   draggable={Boolean(folderId) && !isCoarsePointer}
   onDragStart={() => {
    if (folderId) onDragStart?.({ type: "folder", id: folderId });
   }}
   onDragEnd={onDragEnd}
   {...dropProps}
   onClick={onClick}
  >
   {label}
  </SidePanelRow>
 );
}

function RowMenu({ label, children }: { label: string; children: ReactNode }) {
 return (
  <DropdownMenu>
   <DropdownMenuTrigger asChild>
    <Button
     type="button"
     variant="ghost"
     size="icon-toolbar"
     className="shrink-0 in-data-[slot=side-panel-sheet]:size-11"
     aria-label={label}
    >
     <Ellipsis />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent align="end">{children}</DropdownMenuContent>
  </DropdownMenu>
 );
}

function DirectoryMiniItems({
 activeFolderId,
 filteredArtifacts,
 folders,
 selectedId,
 onExpand,
 onSelectArtifact,
 onSelectFolder,
}: DirectoryProps & { onExpand: () => void }) {
 const entries = useFolderEntries(folders);

 return (
  <>
   <SidePanelMiniItem label="Tìm tệp" tooltipSide="left" onClick={onExpand}>
    <Search />
   </SidePanelMiniItem>
   <SidePanelMiniDivider />
   <SidePanelMiniItem
    label="Tất cả"
    tooltipSide="left"
    active={activeFolderId === "all"}
    aria-pressed={activeFolderId === "all"}
    onClick={() => onSelectFolder("all")}
   >
    <Layers />
   </SidePanelMiniItem>
   <SidePanelMiniItem
    label="Chưa phân loại"
    tooltipSide="left"
    active={activeFolderId === "unfiled"}
    aria-pressed={activeFolderId === "unfiled"}
    onClick={() => onSelectFolder("unfiled")}
   >
    <Inbox />
   </SidePanelMiniItem>
   {entries.map(({ folder, label }) => (
    <SidePanelMiniItem
     key={folder.id}
     label={label}
     tooltipSide="left"
     active={activeFolderId === folder.id}
     aria-pressed={activeFolderId === folder.id}
     onClick={() => onSelectFolder(folder.id)}
    >
     <Folder />
    </SidePanelMiniItem>
   ))}
   {filteredArtifacts.length > 0 ? <SidePanelMiniDivider /> : null}
   {filteredArtifacts.map((artifact) => (
    <SidePanelMiniItem
     key={artifact.id}
     label={artifact.title}
     tooltipSide="left"
     active={artifact.id === selectedId}
     aria-current={artifact.id === selectedId ? "true" : undefined}
     onClick={() => onSelectArtifact(artifact.id)}
    >
     <FileCode2 />
    </SidePanelMiniItem>
   ))}
  </>
 );
}

function FolderChips({
 activeFolderId,
 artifacts,
 folders,
 dragItem,
 isFolderMutating,
 onCreateFolder,
 onDeleteFolder,
 onDragEnd,
 onDragStart,
 onDropOnFolder,
 onSelectFolder,
 onReorderFolder,
}: DirectoryProps) {
 const folderChips = useFolderEntries(folders);
 const activeFolderChip = folderChips.find((chip) => chip.folder.id === activeFolderId) ?? null;
 const activeSiblingIndex = activeFolderChip
  ? activeFolderChip.siblingIds.indexOf(activeFolderChip.folder.id)
  : -1;

 return (
  <div className="grid min-w-0 gap-1">
   <div
    role="group"
    aria-label="Thư mục"
    className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar"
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
      size="icon"
      aria-label={`Đưa ${activeFolderChip.label} lên trước`}
      disabled={isFolderMutating || activeSiblingIndex <= 0}
      onClick={() => onReorderFolder(activeFolderChip.folder.id, "up")}
     >
      <ArrowLeft />
     </Button>
     <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`Đưa ${activeFolderChip.label} ra sau`}
      disabled={isFolderMutating || activeSiblingIndex >= activeFolderChip.siblingIds.length - 1}
      onClick={() => onReorderFolder(activeFolderChip.folder.id, "down")}
     >
      <ArrowRight />
     </Button>
     <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`Xoá thư mục ${activeFolderChip.label}`}
      disabled={isFolderMutating}
      onClick={() => onDeleteFolder(activeFolderChip.folder.id)}
     >
      <Trash2 />
     </Button>
    </div>
   ) : null}
  </div>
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
 const { isDragOver, dropProps } = useFolderDrop({ acceptsFolderDrop, dragItem, folderId, onDrop });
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
   {...dropProps}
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

function ArtifactRows({
 error,
 filteredArtifacts,
 isLoading,
 searchQuery,
 selectedId,
 onCopyArtifactLink,
 onDeleteArtifact,
 onDragEnd,
 onDragStart,
 onEditArtifact,
 onSelectArtifact,
}: DirectoryProps) {
 const isCoarsePointer = useCoarsePointer();

 if (isLoading) return <AppLoading variant="section" label="Đang tải danh sách tệp HTML" />;
 if (error) {
  return (
   <Typography role="alert" variant="bodySmall" tone="danger" className="px-2.5 py-2">
    Không tải được tệp HTML.
   </Typography>
  );
 }
 if (filteredArtifacts.length === 0) {
  return (
   <Typography variant="bodySmall" tone="muted" className="px-2.5 py-2">
    {searchQuery.trim() ? "Không có tệp nào khớp." : "Thư mục này chưa có tệp."}
   </Typography>
  );
 }

 return (
  <ul className="grid min-w-0 gap-0.5">
   {filteredArtifacts.map((artifact) => {
    const active = artifact.id === selectedId;
    const details = `${artifactTypeLabels[artifact.artifactType]} · ${formatDate(artifact.updatedAt)}`;
    return (
     <li key={artifact.id} className="flex min-w-0 items-center gap-0.5">
      <SidePanelRow
       leading={<FileCode2 />}
       active={active}
       aria-current={active ? "true" : undefined}
       title={`${artifact.title}\n${details}`}
       className="flex-1"
       draggable={!isCoarsePointer}
       onDragStart={() => onDragStart({ type: "artifact", id: artifact.id })}
       onDragEnd={onDragEnd}
       onClick={() => onSelectArtifact(artifact.id)}
      >
       <span className="block truncate">{artifact.title}</span>
       <span className="hidden in-data-[slot=side-panel-sheet]:block">
        <Typography as="span" variant="caption" tone="muted" clamp="one">
         {details}
        </Typography>
       </span>
      </SidePanelRow>
      <RowMenu label={`Tùy chọn tệp ${artifact.title}`}>
       <DropdownMenuItem onSelect={() => onEditArtifact(artifact.id)}>
        <Pencil /> Chỉnh thông tin
       </DropdownMenuItem>
       <DropdownMenuItem onSelect={() => onCopyArtifactLink(artifact.id)}>
        <Copy /> Copy link
       </DropdownMenuItem>
       <DropdownMenuSeparator />
       <DropdownMenuItem tone="destructive" onSelect={() => onDeleteArtifact(artifact)}>
        <Trash2 /> Xóa tệp
       </DropdownMenuItem>
      </RowMenu>
     </li>
    );
   })}
  </ul>
 );
}
