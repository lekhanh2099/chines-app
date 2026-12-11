"use client";

import type { ComponentProps, ReactNode } from "react";

import {
 ResizableHandle,
 ResizablePanel,
 ResizablePanelGroup,
} from "@/components/ui/layout/resizable";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/actions/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/overlays/dialog";
import type { MobilePane } from "./HtmlArtifactInspectorPane";

const desktopLayout = {
 "html-artifacts-preview": 72,
 "html-artifacts-inspector": 28,
};
const htmlArtifactsInspectorCollapsedSize = "3.25rem";

type InspectorPanelProps = ComponentProps<typeof ResizablePanel>;

/**
 * Narrow screens: the open file fills the screen, the file list rises as a sheet from
 * its title, and editing a file's details takes the whole screen with a way back.
 */
export function HtmlArtifactsMobileShell({
 activePane,
 editPane,
 filesPane,
 isFilesOpen,
 previewPane,
 onFilesOpenChange,
 onPaneChange,
}: {
 activePane: MobilePane;
 editPane: ReactNode;
 filesPane: ReactNode;
 isFilesOpen: boolean;
 previewPane: ReactNode;
 onFilesOpenChange: (open: boolean) => void;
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
   <Dialog open={isFilesOpen} onOpenChange={onFilesOpenChange}>
    <DialogContent placement="bottomSheet" showCloseButton={false} aria-describedby={undefined}>
     <DialogTitle className="sr-only">Danh sách tệp HTML</DialogTitle>
     <div className="flex shrink-0 justify-center pt-2" aria-hidden="true">
      <div className="h-1 w-10 rounded-full bg-border-strong" />
     </div>
     <div className="min-h-0 flex-1 overflow-hidden rounded-t-xl">{filesPane}</div>
    </DialogContent>
   </Dialog>
  </div>
 );
}

export function HtmlArtifactsDesktopShell({
 inspectorPane,
 inspectorPanelRef,
 previewPane,
 onInspectorResize,
}: {
 inspectorPane: ReactNode;
 inspectorPanelRef: InspectorPanelProps["panelRef"];
 previewPane: ReactNode;
 onInspectorResize: InspectorPanelProps["onResize"];
}) {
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
    onResize={onInspectorResize}
    className="min-h-0 min-w-0 overflow-hidden"
   >
    {inspectorPane}
   </ResizablePanel>
  </ResizablePanelGroup>
 );
}
