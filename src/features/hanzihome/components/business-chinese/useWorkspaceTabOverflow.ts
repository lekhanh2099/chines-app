"use client";

import { useSyncExternalStore } from "react";

const wideDesktop = "(min-width: 80rem)";
const medium = "(min-width: 46rem)";
const tablet = "(min-width: 40rem)";
const mobileWide = "(min-width: 23rem)";

const matches = (query: string) => window.matchMedia(query).matches;

function subscribeToWidth(onChange: () => void) {
 const queries = [wideDesktop, medium, tablet, mobileWide].map((query) => window.matchMedia(query));
 for (const query of queries) query.addEventListener("change", onChange);
 return () => {
  for (const query of queries) query.removeEventListener("change", onChange);
 };
}

function capacityBesideToolbar() {
 return matches(wideDesktop)
  ? Number.MAX_SAFE_INTEGER
  : matches(medium)
    ? 5
    : matches(tablet)
      ? 3
      : 1;
}

function capacityOfWholeRow() {
 return matches(medium)
  ? Number.MAX_SAFE_INTEGER
  : matches(tablet)
    ? 5
    : matches(mobileWide)
      ? 4
      : 3;
}

const capacityBeforeHydration = () => 1;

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
 return useSyncExternalStore(
  subscribeToWidth,
  hasInlineToolbar ? capacityBesideToolbar : capacityOfWholeRow,
  capacityBeforeHydration,
 );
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
