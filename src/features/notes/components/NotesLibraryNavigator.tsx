"use client";

import { useMemo, useState } from "react";
import {
 BookOpen,
 Bookmark,
 CheckCircle2,
 ChevronDown,
 ChevronUp,
 Clock3,
 Ellipsis,
 FileText,
 Folder,
 FolderPlus,
 Inbox,
 NotebookPen,
 Pencil,
 Trash2,
 Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import {
 SidePanelCount,
 SidePanelGroup,
 SidePanelMiniDivider,
 SidePanelMiniItem,
 SidePanelRow,
} from "@/components/layout/workspace/side-panel";
import { Button } from "@/components/ui/actions/button";
import {
 Dialog,
 DialogBody,
 DialogContent,
 DialogDescription,
 DialogFooter,
 DialogHeader,
 DialogTitle,
} from "@/components/ui/overlays/dialog";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/forms/field";
import { Input } from "@/components/ui/forms/input";
import {
 Select,
 SelectContent,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Typography } from "@/components/ui/display/typography";
import { useNoteFolderMutations } from "@/features/notes/hooks/useNoteLibrary";
import {
 buildNoteFolderTree,
 countNoteLibraryView,
 countNotesInFolder,
 getNextNoteFolderPosition,
 type NoteFolderTreeNode,
 type NoteLibraryView,
} from "@/features/notes/note-library-utils";
import type { NoteFolder, NoteFolderColor, NoteListItem } from "@/services/notes/notes.service";
import { NoteFolderColorSchema } from "@/services/notes/notes.service";

type FolderDialogState =
 | { mode: "create"; parentId: string | null }
 | { mode: "rename"; folder: NoteFolder }
 | { mode: "delete"; folder: NoteFolder }
 | null;
type FolderMoveDirection = -1 | 1;

const smartViewDefinitions: Array<{
 value: Exclude<NoteLibraryView, `folder:${string}`>;
 icon: typeof Clock3;
}> = [
 { value: "recent", icon: Clock3 },
 { value: "pdf", icon: FileText },
 { value: "inbox", icon: Bookmark },
 { value: "reading", icon: BookOpen },
 { value: "completed", icon: CheckCircle2 },
 { value: "lesson", icon: NotebookPen },
 { value: "quick", icon: Zap },
 { value: "unfiled", icon: Inbox },
];

/** The name of the current view: a built-in view, or the chosen folder. */
export function useNoteLibraryViewLabel(activeView: NoteLibraryView, folders: NoteFolder[]) {
 const t = useTranslations("Notes");
 const smartView = smartViewDefinitions.find(({ value }) => value === activeView);
 if (smartView) return t(`views.${smartView.value}`);
 return folders.find((folder) => activeView === `folder:${folder.id}`)?.name ?? t("library");
}

export function NotesLibraryNavigator({
 notes,
 pdfNoteIds,
 folders,
 activeView,
 onViewChange,
 onFolderDeleted,
 onNavigate,
}: {
 notes: NoteListItem[];
 pdfNoteIds: Parameters<typeof countNoteLibraryView>[2];
 folders: NoteFolder[];
 activeView: NoteLibraryView;
 onViewChange: (view: NoteLibraryView) => void;
 onFolderDeleted: (folderId: NoteFolder["id"]) => void;
 onNavigate?: () => void;
}) {
 const t = useTranslations("Notes");
 const common = useTranslations("Common");
 const [dialogState, setDialogState] = useState<FolderDialogState>(null);
 const [folderName, setFolderName] = useState("");
 const [folderColor, setFolderColor] = useState<NoteFolderColor>("purple");
 const folderTree = useMemo(() => buildNoteFolderTree(folders), [folders]);
 const {
  createMutation,
  updateMutation,
  deleteMutation,
  moveFolder: moveFolderMutation,
 } = useNoteFolderMutations();

 const openDialog = (state: Exclude<FolderDialogState, null>) => {
  setFolderName(state.mode === "rename" ? state.folder.name : "");
  setFolderColor(state.mode === "rename" ? state.folder.color : "purple");
  setDialogState(state);
 };

 const chooseView = (view: NoteLibraryView) => {
  onViewChange(view);
  onNavigate?.();
 };

 const saveFolder = async () => {
  if (!dialogState || dialogState.mode === "delete" || !folderName.trim()) return;

  try {
   if (dialogState.mode === "create") {
    await createMutation.mutateAsync({
     name: folderName,
     color: folderColor,
     parentId: dialogState.parentId,
     position: getNextNoteFolderPosition(folders, dialogState.parentId),
    });
   } else {
    await updateMutation.mutateAsync({
     folderId: dialogState.folder.id,
     changes: { name: folderName, color: folderColor },
    });
   }
   setDialogState((current) => (current === dialogState ? null : current));
  } catch {
   toast.error(t("folders.saveError"));
  }
 };

 const deleteFolder = async () => {
  if (dialogState?.mode !== "delete") return;
  try {
   await deleteMutation.mutateAsync(dialogState.folder.id);
   onFolderDeleted(dialogState.folder.id);
   setDialogState((current) => (current === dialogState ? null : current));
  } catch {
   toast.error(t("folders.deleteError"));
  }
 };

 const moveFolder = async (folder: NoteFolder, direction: FolderMoveDirection) => {
  try {
   await moveFolderMutation(folder, folders, direction === -1);
  } catch {
   toast.error(t("folders.sortError"));
  }
 };

 return (
  <>
   <nav aria-label={t("library")} className="grid min-w-0 content-start">
    <SidePanelGroup>
     {smartViewDefinitions.map(({ value, icon: Icon }) => (
      <SidePanelRow
       key={value}
       leading={<Icon />}
       trailing={<SidePanelCount>{countNoteLibraryView(notes, value, pdfNoteIds)}</SidePanelCount>}
       active={activeView === value}
       aria-pressed={activeView === value}
       onClick={() => chooseView(value)}
      >
       {t(`views.${value}`)}
      </SidePanelRow>
     ))}
    </SidePanelGroup>

    <SidePanelGroup
     label={t("folders.title")}
     action={
      <Button
       variant="ghost"
       size="icon-toolbar"
       className="shrink-0 in-data-[slot=side-panel-sheet]:size-11"
       aria-label={t("folders.create")}
       onClick={() => openDialog({ mode: "create", parentId: null })}
      >
       <FolderPlus />
      </Button>
     }
    >
     {folderTree.length === 0 ? (
      <Typography as="p" variant="bodySmall" tone="muted" className="px-2.5 py-2">
       {t("folders.empty")}
      </Typography>
     ) : (
      folderTree.map((folder) => (
       <FolderNavigationRow
        key={folder.id}
        folder={folder}
        activeView={activeView}
        notes={notes}
        onChoose={chooseView}
        onCreateChild={(parentId) => openDialog({ mode: "create", parentId })}
        onRename={(item) => openDialog({ mode: "rename", folder: item })}
        onDelete={(item) => openDialog({ mode: "delete", folder: item })}
        onMove={moveFolder}
       />
      ))
     )}
    </SidePanelGroup>
   </nav>

   <Dialog open={dialogState !== null} onOpenChange={(open) => !open && setDialogState(null)}>
    <DialogContent size="sm">
     <DialogHeader>
      <DialogTitle>
       {dialogState?.mode === "delete"
        ? t("folders.deleteTitle")
        : dialogState?.mode === "rename"
          ? t("folders.renameTitle")
          : t("folders.createTitle")}
      </DialogTitle>
      <DialogDescription>
       {dialogState?.mode === "delete" ? t("folders.deleteDescription") : t("folders.description")}
      </DialogDescription>
     </DialogHeader>
     {dialogState?.mode === "delete" ? null : (
      <DialogBody>
       <Field>
        <FieldLabel htmlFor="note-folder-name">{t("folders.name")}</FieldLabel>
        <Input
         id="note-folder-name"
         value={folderName}
         onChange={(event) => setFolderName(event.target.value)}
         maxLength={80}
         autoFocus
        />
       </Field>
       <Field>
        <FieldLabel>{t("folders.color")}</FieldLabel>
        <Select
         value={folderColor}
         onValueChange={(value) => {
          const color = NoteFolderColorSchema.safeParse(value);
          if (color.success) setFolderColor(color.data);
         }}
        >
         <SelectTrigger width="full">
          <SelectValue />
         </SelectTrigger>
         <SelectContent>
          <SelectItem value="purple">{t("folders.colors.purple")}</SelectItem>
          <SelectItem value="blue">{t("folders.colors.blue")}</SelectItem>
          <SelectItem value="green">{t("folders.colors.green")}</SelectItem>
          <SelectItem value="orange">{t("folders.colors.orange")}</SelectItem>
          <SelectItem value="rose">{t("folders.colors.rose")}</SelectItem>
          <SelectItem value="slate">{t("folders.colors.slate")}</SelectItem>
         </SelectContent>
        </Select>
       </Field>
      </DialogBody>
     )}
     <DialogFooter>
      <Button variant="outline" onClick={() => setDialogState(null)}>
       {common("actions.cancel")}
      </Button>
      <Button
       variant={dialogState?.mode === "delete" ? "destructive" : "default"}
       disabled={
        createMutation.isPending ||
        updateMutation.isPending ||
        deleteMutation.isPending ||
        (dialogState?.mode !== "delete" && !folderName.trim())
       }
       onClick={dialogState?.mode === "delete" ? deleteFolder : saveFolder}
      >
       {dialogState?.mode === "delete" ? t("folders.delete") : common("actions.save")}
      </Button>
     </DialogFooter>
    </DialogContent>
   </Dialog>
  </>
 );
}

/** The library at mini size: the views, then every folder in tree order. */
export function NotesLibraryMiniNavigation({
 folders,
 activeView,
 onViewChange,
}: {
 folders: NoteFolder[];
 activeView: NoteLibraryView;
 onViewChange: (view: NoteLibraryView) => void;
}) {
 const t = useTranslations("Notes");
 const folderItems = useMemo(
  () => buildNoteFolderTree(folders).flatMap((folder) => [folder, ...folder.children]),
  [folders],
 );

 return (
  <nav aria-label={t("library")} className="flex flex-col items-center gap-1">
   {smartViewDefinitions.map(({ value, icon: Icon }) => (
    <SidePanelMiniItem
     key={value}
     label={t(`views.${value}`)}
     active={activeView === value}
     aria-pressed={activeView === value}
     onClick={() => onViewChange(value)}
    >
     <Icon />
    </SidePanelMiniItem>
   ))}
   {folderItems.length > 0 ? <SidePanelMiniDivider /> : null}
   {folderItems.map((folder) => {
    const view: NoteLibraryView = `folder:${folder.id}`;
    return (
     <SidePanelMiniItem
      key={folder.id}
      label={folder.name}
      active={activeView === view}
      aria-pressed={activeView === view}
      onClick={() => onViewChange(view)}
     >
      <Folder />
     </SidePanelMiniItem>
    );
   })}
  </nav>
 );
}

function FolderNavigationRow({
 folder,
 activeView,
 notes,
 onChoose,
 onCreateChild,
 onRename,
 onDelete,
 onMove,
}: {
 folder: NoteFolderTreeNode;
 activeView: NoteLibraryView;
 notes: NoteListItem[];
 onChoose: (view: NoteLibraryView) => void;
 onCreateChild: (parentId: string) => void;
 onRename: (folder: NoteFolder) => void;
 onDelete: (folder: NoteFolder) => void;
 onMove: (folder: NoteFolder, direction: FolderMoveDirection) => void;
}) {
 const t = useTranslations("Notes.folders");
 const view: NoteLibraryView = `folder:${folder.id}`;
 const count = countNotesInFolder(notes, folder.id);

 return (
  <div className="grid min-w-0 gap-0.5">
   <div className="flex min-w-0 items-center gap-0.5">
    <SidePanelRow
     leading={<Folder />}
     trailing={<SidePanelCount>{count}</SidePanelCount>}
     active={activeView === view}
     aria-pressed={activeView === view}
     title={folder.name}
     className="flex-1"
     onClick={() => onChoose(view)}
    >
     {folder.name}
    </SidePanelRow>
    <DropdownMenu>
     <DropdownMenuTrigger asChild>
      <Button
       variant="ghost"
       size="icon-toolbar"
       className="shrink-0 in-data-[slot=side-panel-sheet]:size-11"
       aria-label={t("options", { name: folder.name })}
      >
       <Ellipsis />
      </Button>
     </DropdownMenuTrigger>
     <DropdownMenuContent align="end">
      {folder.parentId === null ? (
       <DropdownMenuItem onSelect={() => onCreateChild(folder.id)}>
        <FolderPlus /> {t("addChild")}
       </DropdownMenuItem>
      ) : null}
      <DropdownMenuItem onSelect={() => onRename(folder)}>
       <Pencil /> {t("rename")}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => onMove(folder, -1)}>
       <ChevronUp /> {t("moveUp")}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => onMove(folder, 1)}>
       <ChevronDown /> {t("moveDown")}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem tone="destructive" onSelect={() => onDelete(folder)}>
       <Trash2 /> {t("delete")}
      </DropdownMenuItem>
     </DropdownMenuContent>
    </DropdownMenu>
   </div>
   {folder.children.length > 0 ? (
    <div className="relative grid min-w-0 gap-0.5 pl-6 before:absolute before:inset-y-0 before:left-3 before:w-px before:bg-border-subtle">
     {folder.children.map((child) => (
      <FolderNavigationRow
       key={child.id}
       folder={child}
       activeView={activeView}
       notes={notes}
       onChoose={onChoose}
       onCreateChild={onCreateChild}
       onRename={onRename}
       onDelete={onDelete}
       onMove={onMove}
      />
     ))}
    </div>
   ) : null}
  </div>
 );
}
