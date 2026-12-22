"use client";

import type { ComponentProps } from "react";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import type { ArtifactFormState } from "../html-artifact-page-utils";
import type { HtmlArtifact } from "../html-artifact.schema";
import { DirectorySidePanel } from "./HtmlArtifactDirectory";
import { EditorPane, type ArtifactSubmitHandler, type Nullable } from "./HtmlArtifactEditor";

const MobilePaneSchema = z.enum(["preview", "edit"]);
export const InspectorTabSchema = z.enum(["files", "edit"]);
export type MobilePane = z.infer<typeof MobilePaneSchema>;
export type InspectorTab = z.infer<typeof InspectorTabSchema>;

export function RightInspectorPane({
 activeTab,
 artifact,
 defaultFolderId,
 isDeleting,
 isMinimized,
 isSaving,
 onDelete,
 onDraftChange,
 onMinimizedChange,
 onSubmit,
 onTabChange,
 ...directoryProps
}: Omit<ComponentProps<typeof DirectorySidePanel>, "isMini" | "onMiniChange"> & {
 activeTab: InspectorTab;
 artifact: Nullable<HtmlArtifact>;
 defaultFolderId: Nullable<string>;
 isDeleting: boolean;
 isMinimized: boolean;
 isSaving: boolean;
 onDelete: () => void;
 onDraftChange: (formState: ArtifactFormState) => void;
 onMinimizedChange: (minimized: boolean) => void;
 onSubmit: ArtifactSubmitHandler;
 onTabChange: (tab: InspectorTab) => void;
}) {
 if (isMinimized || activeTab === "files") {
  return (
   <DirectorySidePanel {...directoryProps} isMini={isMinimized} onMiniChange={onMinimizedChange} />
  );
 }

 return (
  <aside
   aria-label="Chỉnh tệp"
   className="flex h-full min-h-0 flex-col overflow-hidden border-l border-border-subtle bg-bg-primary"
  >
   <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border-subtle pr-4 pl-1.5">
    <Button type="button" variant="ghost" size="toolbar" onClick={() => onTabChange("files")}>
     <ArrowLeft data-icon="inline-start" />
     Danh sách tệp
    </Button>
    <Typography
     as="h2"
     variant="label"
     weight="semibold"
     clamp="one"
     className="min-w-0 flex-1 text-right"
    >
     Chỉnh tệp
    </Typography>
   </div>
   <div className="min-h-0 flex-1 overflow-hidden">
    <EditorPane
     key={artifact?.id ?? `new-${defaultFolderId ?? "none"}`}
     artifact={artifact}
     defaultFolderId={defaultFolderId}
     folders={directoryProps.folders}
     embedded
     isSaving={isSaving}
     isDeleting={isDeleting}
     onDraftChange={onDraftChange}
     onSubmit={onSubmit}
     onDelete={onDelete}
    />
   </div>
  </aside>
 );
}
