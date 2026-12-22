"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { useTranslations } from "next-intl";
import { Activity, Suspense, useState, type ReactNode } from "react";

import { AppLoading } from "@/components/ui/feedback/app-loading";

function RouteLoading() {
 const t = useTranslations("Shell.workspace");
 return (
  <div className="hanzihome-static-page flex min-h-0 flex-1 items-center justify-center">
   <AppLoading variant="page" label={t("loading")} />
  </div>
 );
}

/**
 * Shows the loading text inside the app shell as soon as the learner opens another page, until that
 * page has arrived.
 *
 * A route `loading` file would do the same for the page that the browser loads first. React sends
 * long content behind such a boundary as a hidden part of the HTML, and a slow phone shows the
 * loading text until it has run the scripts. That first page stands in an `Activity` instead, which
 * is part of the visible HTML and still lets the shell become interactive before the page does.
 */
export function RouteLoadingBoundary({ children }: { children: ReactNode }) {
 const segment = useSelectedLayoutSegment();
 const [loadedSegment] = useState(segment);
 const [hasNavigated, setHasNavigated] = useState(false);
 if (!hasNavigated && segment !== loadedSegment) setHasNavigated(true);
 if (!hasNavigated) return <Activity>{children}</Activity>;

 return (
  <Suspense key={segment} fallback={<RouteLoading />}>
   {children}
  </Suspense>
 );
}
