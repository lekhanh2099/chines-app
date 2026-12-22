"use client";

import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

function useBrowserQuery() {
 return useSearchParams().toString();
}

// Asking for the query while a page is prerendered leaves everything around the caller out of it.
const useCurrentQuery = typeof window === "undefined" ? () => "" : useBrowserQuery;

/**
 * The query of the address, for content that belongs in a prerendered page. The page itself, and the
 * first render in the browser that has to repeat it, use the query that the page was built with.
 */
export function useAddressQuery(builtWith = "") {
 const query = useCurrentQuery();
 return useSyncExternalStore(
  subscribe,
  () => query,
  () => builtWith,
 );
}
