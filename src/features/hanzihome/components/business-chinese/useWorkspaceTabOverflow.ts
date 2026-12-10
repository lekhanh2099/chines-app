"use client";

import { useEffect, useState } from "react";

/**
 * How many lesson/article tabs fit comfortably on the tab row:
 * 1 on phones, scaled for tablets, and all tabs once horizontal room is available
 * (reserving extra space only when an inline reader toolbar sits on the same row).
 */
export function useWorkspaceTabCapacity({
 hasInlineToolbar = false,
}: {
 hasInlineToolbar?: boolean;
} = {}) {
 const [tabCapacity, setTabCapacity] = useState(1);
 useEffect(() => {
  const wideDesktop = window.matchMedia("(min-width: 80rem)");
  const medium = window.matchMedia("(min-width: 46rem)");
  const tablet = window.matchMedia("(min-width: 40rem)");
  const update = () => {
   if (hasInlineToolbar) {
    setTabCapacity(
     wideDesktop.matches ? Number.MAX_SAFE_INTEGER : medium.matches ? 5 : tablet.matches ? 3 : 1,
    );
    return;
   }
   setTabCapacity(medium.matches ? Number.MAX_SAFE_INTEGER : tablet.matches ? 5 : 1);
  };
  update();
  wideDesktop.addEventListener("change", update);
  medium.addEventListener("change", update);
  tablet.addEventListener("change", update);
  return () => {
   wideDesktop.removeEventListener("change", update);
   medium.removeEventListener("change", update);
   tablet.removeEventListener("change", update);
  };
 }, [hasInlineToolbar]);
 return tabCapacity;
}

/** Splits tabs into the visible row (always including the active tab) and the overflow menu. */
export function splitWorkspaceTabs<T extends { key: string }>(
 tabs: readonly T[],
 activeKey: string,
 capacity: number,
) {
 const visibleTabs = tabs.slice(0, capacity);
 const activeTab = tabs.find((tab) => tab.key === activeKey);
 if (activeTab && !visibleTabs.some((tab) => tab.key === activeKey)) {
  visibleTabs.splice(visibleTabs.length - 1, 1, activeTab);
 }
 const overflowTabs = tabs.filter((tab) => !visibleTabs.some((visible) => visible.key === tab.key));
 return { visibleTabs, overflowTabs };
}
