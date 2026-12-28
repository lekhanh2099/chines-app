"use client";

import { useQuery } from "@tanstack/react-query";

import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";

/**
 * Loads the bundled radicals on demand. They are an immutable static chunk, so they are fetched
 * once per session and never refetched.
 */
export function useRadicals(enabled = true) {
 return useQuery({
  queryKey: hanzihomeQueryKeys.radicals,
  enabled,
  staleTime: Infinity,
  gcTime: Infinity,
  networkMode: "always",
  queryFn: async () => {
   const { getRadicals } = await import("../static-json/radicals-static-content");
   return getRadicals();
  },
 });
}
