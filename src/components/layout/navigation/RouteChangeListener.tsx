"use client";

import { Suspense, useEffect, useEffectEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type RouteChangeListenerProps = {
 onRouteChange: () => void;
};

function RouteChangeEffect({ onRouteChange }: RouteChangeListenerProps) {
 const pathname = usePathname();
 const search = useSearchParams().toString();
 const handleRouteChange = useEffectEvent(onRouteChange);

 useEffect(() => {
  handleRouteChange();
 }, [pathname, search]);

 return null;
}

/**
 * Reacts to every path or query change, including the first one. Reading the query makes everything
 * up to the closest Suspense boundary client-only, so shell code that merely reacts to it listens
 * here and leaves the rest of the shell in the prerendered page.
 */
export function RouteChangeListener({ onRouteChange }: RouteChangeListenerProps) {
 return (
  <Suspense fallback={null}>
   <RouteChangeEffect onRouteChange={onRouteChange} />
  </Suspense>
 );
}
