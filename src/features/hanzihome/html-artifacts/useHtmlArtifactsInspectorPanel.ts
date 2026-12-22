"use client";

import { useSidePanelSize } from "@/components/layout/workspace/side-panel";
import { usePanelRef } from "@/components/ui/layout/resizable";

export function useHtmlArtifactsInspectorPanel() {
 const { isMini: isInspectorMinimized, setIsMini: setInspectorMinimized } =
  useSidePanelSize("html-files");
 const inspectorPanelRef = usePanelRef();

 /** Remembers the size reached by dragging the resize handle. */
 const syncInspectorMinimized = () => {
  const isCollapsed = inspectorPanelRef.current?.isCollapsed();
  if (isCollapsed === undefined || isCollapsed === isInspectorMinimized) return;
  setInspectorMinimized(isCollapsed);
 };

 return {
  inspectorPanelRef,
  isInspectorMinimized,
  setInspectorMinimized,
  syncInspectorMinimized,
 };
}
