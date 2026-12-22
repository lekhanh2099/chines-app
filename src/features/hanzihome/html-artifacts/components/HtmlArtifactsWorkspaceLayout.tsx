"use client";

import { useEffect, type ReactNode } from "react";

import {
 ResizableHandle,
 ResizablePanel,
 ResizablePanelGroup,
 type usePanelRef,
} from "@/components/ui/layout/resizable";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/actions/button";
import type { MobilePane } from "./HtmlArtifactInspectorPane";

const desktopLayout = {
 "html-artifacts-preview": 72,
 "html-artifacts-inspector": 28,
};
const htmlArtifactsInspectorCollapsedSize = "3.5rem";

/**
 * Narrow screens: the open file fills the screen, the file list rises as a sheet from
 * its title, and editing a file's details takes the whole screen with a way back.
 */
export function HtmlArtifactsMobileShell({
 activePane,
 editPane,
 filesSheet,
 previewPane,
 onPaneChange,
}: {
 activePane: MobilePane;
 editPane: ReactNode;
 filesSheet: ReactNode;
 previewPane: ReactNode;
 onPaneChange: (pane: MobilePane) => void;
}) {
 return (
  <div className="html-artifacts-mobile-shell flex min-h-0 flex-1 flex-col overflow-hidden">
   {activePane === "edit" ? (
    <>
     <div className="flex shrink-0 items-center gap-2 border-b border-border-default bg-bg-card px-2 py-1.5">
      <Button type="button" variant="ghost" size="touch" onClick={() => onPaneChange("preview")}>
       <ArrowLeft data-icon="inline-start" />
       Quay lại tệp
      </Button>
     </div>
     <div className="min-h-0 flex-1 overflow-hidden">{editPane}</div>
    </>
   ) : (
    <div className="min-h-0 flex-1 overflow-hidden">{previewPane}</div>
   )}
   {filesSheet}
  </div>
 );
}

export function HtmlArtifactsDesktopShell({
 inspectorPane,
 inspectorPanelRef,
 isInspectorMinimized,
 previewPane,
 onInspectorResize,
}: {
 inspectorPane: ReactNode;
 inspectorPanelRef: ReturnType<typeof usePanelRef>;
 isInspectorMinimized: boolean;
 previewPane: ReactNode;
 onInspectorResize: () => void;
}) {
 // The remembered size is the owner; dragging the handle reports back through `onResize`.
 useEffect(() => {
  const panel = inspectorPanelRef.current;
  if (!panel || panel.isCollapsed() === isInspectorMinimized) return;
  if (isInspectorMinimized) panel.collapse();
  else panel.expand();
 }, [inspectorPanelRef, isInspectorMinimized]);

 return (
  <ResizablePanelGroup
   id="html-artifacts-panels"
   key="html-artifacts-layout-v3"
   orientation="horizontal"
   defaultLayout={desktopLayout}
   className="html-artifacts-desktop-shell min-h-0 min-w-0 flex-1 overflow-hidden bg-border-default"
  >
   <ResizablePanel
    id="html-artifacts-preview"
    defaultSize={`${desktopLayout["html-artifacts-preview"]}%`}
    minSize="52%"
    className="min-h-0 min-w-0 overflow-hidden"
   >
    {previewPane}
   </ResizablePanel>
   <ResizableHandle />
   <ResizablePanel
    id="html-artifacts-inspector"
    defaultSize={`${desktopLayout["html-artifacts-inspector"]}%`}
    minSize="24%"
    maxSize="42%"
    collapsible
    collapsedSize={htmlArtifactsInspectorCollapsedSize}
    panelRef={inspectorPanelRef}
    onResize={(_size, _id, previousSize) => {
     // The first report is the default size, not a choice.
     if (previousSize) onInspectorResize();
    }}
    className="min-h-0 min-w-0 overflow-hidden"
   >
    {inspectorPane}
   </ResizablePanel>
  </ResizablePanelGroup>
 );
}
