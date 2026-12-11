"use client";

import type { ComponentProps } from "react";
import { useEffect, useRef, useState } from "react";
import {
 ChevronDown,
 CloudAlert,
 CloudCheck,
 CloudUpload,
 Code2,
 FileCode2,
 Maximize2,
 Minimize2,
 PanelRightClose,
 PanelRightOpen,
 Upload,
} from "lucide-react";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Typography } from "@/components/ui/display/typography";
import { cn } from "@/lib/utils";
import type { JsonFieldValue } from "@/types/json";
import { getHtmlArtifactTitle as getArtifactTitle } from "../html-artifact-display-utils";
import type { ArtifactFormState } from "../html-artifact-page-utils";
import { injectRuntimeStateBridge, isRuntimeStateMessage } from "../html-artifact-runtime-bridge";
import type {
 HtmlArtifact,
 HtmlArtifactFolder,
 HtmlArtifactRuntimeState,
 HtmlArtifactSummary,
} from "../html-artifact.schema";
import type { RuntimeSyncState } from "../useHtmlArtifactRuntimeStateSave";
import { EditorPane, type ArtifactSubmitHandler, type Nullable } from "./HtmlArtifactEditor";
import { HtmlArtifactActionsMenu, type HtmlArtifactMenuActions } from "./HtmlArtifactActionsMenu";

export type PreviewMode = "iframe" | "editor";

export function PreviewPane({
 actions,
 defaultFolderId,
 editorArtifact,
 folders,
 frameVersion,
 isDesktop,
 isFocused,
 isDeleting,
 isInspectorMinimized,
 isSaving,
 mode,
 selectedArtifact,
 selectedSummary,
 runtimeState,
 runtimeStateFailed,
 isFetching,
 syncState,
 onDraftChange,
 onModeChange,
 onOpenFiles,
 onRetrySync,
 onRuntimeStateChange,
 onSubmit,
 onToggleInspector,
 onToggleFocus,
}: {
 actions: HtmlArtifactMenuActions;
 defaultFolderId: Nullable<string>;
 editorArtifact: Nullable<HtmlArtifact>;
 folders: HtmlArtifactFolder[];
 /** Bumped to reload the page in the frame, e.g. after its progress was reset. */
 frameVersion: number;
 isDesktop: boolean;
 isFocused: boolean;
 isDeleting: boolean;
 isInspectorMinimized: boolean;
 isSaving: boolean;
 mode: PreviewMode;
 selectedArtifact: Nullable<HtmlArtifact>;
 selectedSummary: Nullable<HtmlArtifactSummary>;
 runtimeState: HtmlArtifactRuntimeState;
 runtimeStateFailed: boolean;
 isFetching: boolean;
 syncState: RuntimeSyncState;
 onDraftChange: (formState: ArtifactFormState) => void;
 onModeChange: (mode: PreviewMode) => void;
 onOpenFiles: () => void;
 onRetrySync: () => void;
 onRuntimeStateChange: (artifactId: string, state: HtmlArtifactRuntimeState) => void;
 onSubmit: ArtifactSubmitHandler;
 onToggleInspector: () => void;
 onToggleFocus: () => void;
}) {
 const iframeRef = useRef<HTMLIFrameElement>(null);
 const iframeSrcDoc =
  selectedArtifact && !isFetching
   ? injectRuntimeStateBridge(selectedArtifact.html, selectedArtifact.id, runtimeState)
   : "";
 const title = getArtifactTitle(selectedArtifact ?? selectedSummary);
 const hasArtifact = Boolean(selectedArtifact);

 useEffect(() => {
  const handleMessage = (event: MessageEvent<JsonFieldValue>) => {
   if (event.source !== iframeRef.current?.contentWindow) return;
   if (!isRuntimeStateMessage(event.data)) return;
   onRuntimeStateChange(event.data.artifactId, event.data.state);
  };
  window.addEventListener("message", handleMessage);
  return () => window.removeEventListener("message", handleMessage);
 }, [onRuntimeStateChange]);

 const syncIndicator = hasArtifact ? (
  <RuntimeSyncIndicator
   compact={!isDesktop}
   failed={runtimeStateFailed}
   syncState={syncState}
   onRetry={onRetrySync}
  />
 ) : null;
 const menu = (
  <HtmlArtifactActionsMenu
   actions={actions}
   hasArtifact={hasArtifact}
   mode={mode}
   showModeItems={!isDesktop}
   onModeChange={onModeChange}
  />
 );
 const focusButton = (
  <Button
   type="button"
   variant="outline"
   size="icon-toolbar"
   aria-label={isFocused ? "Thu nhỏ" : "Phóng to toàn màn hình"}
   title={isFocused ? "Thu nhỏ (Esc)" : "Phóng to"}
   onClick={onToggleFocus}
  >
   {isFocused ? <Minimize2 /> : <Maximize2 />}
  </Button>
 );

 return (
  <section className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-bg-card">
   {isDesktop ? (
    <div className="flex h-13 shrink-0 items-center gap-2 border-b border-border-default bg-bg-card px-3">
     <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <Typography as="h2" variant="cardTitle" weight="black" clamp="one">
       {title}
      </Typography>
      {syncIndicator}
     </div>
     <SegmentedControl
      value={mode}
      items={[
       { key: "iframe", label: "Làm bài", icon: Code2 },
       { key: "editor", label: "Sửa HTML", icon: FileCode2 },
      ]}
      onChange={onModeChange}
      className="w-auto shrink-0"
      aria-label="Chọn chế độ xem HTML"
     />
     {focusButton}
     {menu}
     {!isFocused ? (
      <Button
       type="button"
       variant="outline"
       size="icon-toolbar"
       aria-label={isInspectorMinimized ? "Hiện danh sách tệp" : "Ẩn danh sách tệp"}
       title={isInspectorMinimized ? "Hiện danh sách tệp" : "Ẩn danh sách tệp"}
       onClick={onToggleInspector}
      >
       {isInspectorMinimized ? <PanelRightOpen /> : <PanelRightClose />}
      </Button>
     ) : null}
    </div>
   ) : (
    <div className="flex shrink-0 items-center gap-1.5 border-b border-border-default bg-bg-card px-2 py-1.5">
     <Button
      type="button"
      variant="outline"
      size="touch"
      align="start"
      className="min-w-0 flex-1"
      aria-label={`Đổi tệp: ${title}`}
      onClick={onOpenFiles}
     >
      <FileCode2 data-icon="inline-start" className="text-accent-text" />
      <span className="min-w-0 flex-1 truncate text-left">{title}</span>
      <ChevronDown data-icon="inline-end" className="text-text-muted" />
     </Button>
     {syncIndicator}
     {focusButton}
     {menu}
    </div>
   )}
   <div
    className={cn(
     "min-h-0 flex-1",
     mode === "editor" ? "overflow-hidden" : "overflow-auto bg-surface",
    )}
   >
    {mode === "editor" ? (
     <EditorPane
      key={editorArtifact?.id ?? `new-${defaultFolderId ?? "none"}`}
      artifact={editorArtifact}
      defaultFolderId={defaultFolderId}
      folders={folders}
      htmlOnly
      isSaving={isSaving}
      isDeleting={isDeleting}
      onDraftChange={onDraftChange}
      onSubmit={onSubmit}
      onDelete={actions.onDelete}
     />
    ) : isFetching ? (
     <AppLoading variant="section" label="Đang tải bản xem trước HTML" className="h-full" />
    ) : selectedArtifact ? (
     <StableHtmlArtifactIframe
      key={`${getHtmlArtifactFrameKey(selectedArtifact.id, selectedArtifact.html)}-${frameVersion}`}
      artifact={selectedArtifact}
      initialSrcDoc={iframeSrcDoc}
      iframeRef={iframeRef}
     />
    ) : (
     <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <Typography tone="muted" weight="bold">
       Chọn một tệp, bấm Nhập file, hoặc dán HTML rồi bấm Lưu.
      </Typography>
      <Button type="button" variant="outline" size="toolbar" onClick={() => actions.onImport()}>
       <Upload data-icon="inline-start" />
       Nhập file
      </Button>
     </div>
    )}
   </div>
  </section>
 );
}

function formatSyncTime(date: Date) {
 return new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
 }).format(date);
}

function RuntimeSyncIndicator({
 compact,
 failed,
 syncState,
 onRetry,
}: {
 compact: boolean;
 failed: boolean;
 syncState: RuntimeSyncState;
 onRetry: () => void;
}) {
 if (syncState.status === "error") {
  return (
   <Button
    type="button"
    variant="warning"
    size={compact ? "icon-toolbar" : "toolbar"}
    className="shrink-0"
    aria-label="Chưa lưu được tiến độ, bấm để thử lại"
    title="Chưa lưu được tiến độ, bấm để thử lại"
    onClick={onRetry}
   >
    <CloudAlert data-icon={compact ? undefined : "inline-start"} />
    {compact ? null : "Lỗi lưu · Thử lại"}
   </Button>
  );
 }
 const isSaving = syncState.status === "pending" || syncState.status === "saving";
 const label = failed
  ? "Chưa tải được tiến độ đã lưu"
  : isSaving
    ? "Đang lưu tiến độ…"
    : syncState.syncedAt
      ? `Đã đồng bộ · ${formatSyncTime(syncState.syncedAt)}`
      : "Đã đồng bộ";
 const Icon = failed ? CloudAlert : isSaving ? CloudUpload : CloudCheck;
 return (
  <Badge
   variant={failed ? "danger" : isSaving ? "default" : "success"}
   size="lg"
   casing="natural"
   role="status"
   aria-label={label}
   title={label}
   className="shrink-0"
  >
   <Icon aria-hidden="true" />
   {compact ? null : <span className="whitespace-nowrap">{label}</span>}
  </Badge>
 );
}

function getHtmlArtifactFrameKey(artifactId: string, html: string) {
 let hash = 0;
 for (let index = 0; index < html.length; index += 1)
  hash = (hash * 31 + html.charCodeAt(index)) >>> 0;
 return `${artifactId}-${html.length}-${hash.toString(36)}`;
}

function StableHtmlArtifactIframe({
 artifact,
 initialSrcDoc,
 iframeRef,
}: {
 artifact: HtmlArtifact;
 initialSrcDoc: string;
 iframeRef: ComponentProps<"iframe">["ref"];
}) {
 const [frameSrc] = useState(() =>
  URL.createObjectURL(new Blob([initialSrcDoc], { type: "text/html;charset=utf-8" })),
 );
 useEffect(() => () => URL.revokeObjectURL(frameSrc), [frameSrc]);
 return (
  <iframe
   ref={iframeRef}
   title={artifact.title}
   sandbox="allow-scripts allow-modals"
   referrerPolicy="no-referrer"
   src={frameSrc}
   className="h-full min-h-[32rem] w-full border-0"
  />
 );
}
