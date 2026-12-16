"use client";

import { useEffect, useState } from "react";

/**
 * How many lesson/article tabs fit comfortably on the tab row:
 * 3–4 on phones when the row has no inline toolbar (1 before hydration or with an inline toolbar),
 * scaled for tablets, and all tabs once horizontal room is available.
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
  const mobileWide = window.matchMedia("(min-width: 23rem)");
  const update = () => {
   if (hasInlineToolbar) {
    setTabCapacity(
     wideDesktop.matches ? Number.MAX_SAFE_INTEGER : medium.matches ? 5 : tablet.matches ? 3 : 1,
    );
    return;
   }
   setTabCapacity(
    medium.matches ? Number.MAX_SAFE_INTEGER : tablet.matches ? 5 : mobileWide.matches ? 4 : 3,
   );
  };
  update();
  wideDesktop.addEventListener("change", update);
  medium.addEventListener("change", update);
  tablet.addEventListener("change", update);
  mobileWide.addEventListener("change", update);
  return () => {
   wideDesktop.removeEventListener("change", update);
   medium.removeEventListener("change", update);
   tablet.removeEventListener("change", update);
   mobileWide.removeEventListener("change", update);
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
