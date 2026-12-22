"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Tabs, TabsContent } from "@/components/ui/navigation/tabs";
import { BusinessChineseWorkspaceNavMenu } from "./BusinessChineseWorkspaceNavMenu";
import { splitWorkspaceTabs } from "./useWorkspaceTabOverflow";

type WorkspaceTabsProps = ComponentProps<typeof Tabs<string>>;

/**
 * The tab row of a lesson and the panel under it. A chosen tab is marked at once; its content takes
 * a slow phone much longer to build, so that starts when the mark is on screen.
 */
export function BusinessChineseWorkspaceTabs({
 tabs,
 capacity,
 activeView,
 onActiveViewChange,
 panelClassName,
 children,
 ...rowProps
}: Pick<WorkspaceTabsProps, "actions" | "itemMenu" | "aria-label" | "className"> & {
 tabs: NonNullable<WorkspaceTabsProps["items"]>;
 capacity: number;
 activeView: string;
 onActiveViewChange: (value: string) => void;
 panelClassName: string;
 children: ReactNode;
}) {
 const [mark, setMark] = useState({ view: activeView, openView: activeView });
 // The mark follows the open view, also when that changes without a tap on this row.
 if (mark.openView !== activeView) setMark({ view: activeView, openView: activeView });
 const frame = useRef(0);
 useEffect(() => () => cancelAnimationFrame(frame.current), []);
 const chooseTab = (value: string) => {
  setMark({ view: value, openView: activeView });
  cancelAnimationFrame(frame.current);
  // A frame's callbacks run before it is painted, so the content waits for the next frame.
  frame.current = requestAnimationFrame(() => {
   frame.current = requestAnimationFrame(() => onActiveViewChange(value));
  });
 };
 const { visibleTabs, overflowTabs } = splitWorkspaceTabs(tabs, mark.view, capacity);

 return (
  <Tabs
   value={mark.view}
   items={visibleTabs}
   onValueChange={chooseTab}
   overflow={
    <BusinessChineseWorkspaceNavMenu
     tabs={overflowTabs}
     activeView={mark.view}
     onActiveViewChange={chooseTab}
    />
   }
   {...rowProps}
  >
   <TabsContent value={mark.view} className={panelClassName}>
    {children}
   </TabsContent>
  </Tabs>
 );
}
