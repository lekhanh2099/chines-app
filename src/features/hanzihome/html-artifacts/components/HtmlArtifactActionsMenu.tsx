"use client";

import { useRef } from "react";
import {
 Code2,
 Copy,
 Download,
 FileCode2,
 FileUp,
 MoreHorizontal,
 Pencil,
 PlugZap,
 RotateCcw,
 Trash2,
 Upload,
} from "lucide-react";

import { Button } from "@/components/ui/actions/button";
import { Input } from "@/components/ui/forms/input";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import type { PreviewMode } from "./HtmlArtifactPreview";

export type HtmlArtifactMenuActions = {
 onEditDetails: () => void;
 onImport: () => void;
 onReplaceFromFile: (file: File) => void;
 onDownload: () => void;
 onCopyLink: () => void;
 onOpenPublish: () => void;
 onResetProgress: () => void;
 onDelete: () => void;
};

/** The current file's less frequent actions, behind one ⋯ button. */
export function HtmlArtifactActionsMenu({
 actions,
 hasArtifact,
 mode,
 showModeItems,
 onModeChange,
}: {
 actions: HtmlArtifactMenuActions;
 hasArtifact: boolean;
 mode: PreviewMode;
 /** On narrow screens the Làm bài / Sửa HTML switch lives in this menu. */
 showModeItems: boolean;
 onModeChange: (mode: PreviewMode) => void;
}) {
 const replaceInputRef = useRef<HTMLInputElement>(null);

 return (
  <>
   <Input
    ref={replaceInputRef}
    type="file"
    accept=".html,.htm,.xhtml,text/html"
    className="hidden"
    tabIndex={-1}
    aria-hidden="true"
    onChange={(event) => {
     const file = event.target.files?.[0];
     event.target.value = "";
     if (file) actions.onReplaceFromFile(file);
    }}
   />
   <DropdownMenu>
    <DropdownMenuTrigger asChild>
     <Button
      type="button"
      variant="outline"
      size="icon-toolbar"
      aria-label="Thêm thao tác với tệp"
      title="Thêm thao tác"
     >
      <MoreHorizontal />
     </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" width="md">
     {showModeItems ? (
      <>
       {mode === "editor" ? (
        <DropdownMenuItem onSelect={() => onModeChange("iframe")}>
         <Code2 />
         Quay lại làm bài
        </DropdownMenuItem>
       ) : (
        <DropdownMenuItem onSelect={() => onModeChange("editor")}>
         <FileCode2 />
         Sửa HTML
        </DropdownMenuItem>
       )}
       <DropdownMenuSeparator />
      </>
     ) : null}
     <DropdownMenuItem disabled={!hasArtifact} onSelect={actions.onEditDetails}>
      <Pencil />
      Đổi tên, thư mục, loại…
     </DropdownMenuItem>
     <DropdownMenuItem onSelect={actions.onImport}>
      <Upload />
      Nhập file HTML mới…
     </DropdownMenuItem>
     <DropdownMenuItem disabled={!hasArtifact} onSelect={() => replaceInputRef.current?.click()}>
      <FileUp />
      Thay nội dung bằng file…
     </DropdownMenuItem>
     <DropdownMenuItem disabled={!hasArtifact} onSelect={actions.onDownload}>
      <Download />
      Tải xuống .html
     </DropdownMenuItem>
     <DropdownMenuItem disabled={!hasArtifact} onSelect={actions.onCopyLink}>
      <Copy />
      Sao chép liên kết
     </DropdownMenuItem>
     <DropdownMenuItem onSelect={actions.onOpenPublish}>
      <PlugZap />
      Kết nối publish
     </DropdownMenuItem>
     <DropdownMenuSeparator />
     <DropdownMenuItem disabled={!hasArtifact} onSelect={actions.onResetProgress}>
      <RotateCcw />
      Đặt lại tiến độ tệp này
     </DropdownMenuItem>
     <DropdownMenuItem tone="destructive" disabled={!hasArtifact} onSelect={actions.onDelete}>
      <Trash2 />
      Xoá tệp
     </DropdownMenuItem>
    </DropdownMenuContent>
   </DropdownMenu>
  </>
 );
}
