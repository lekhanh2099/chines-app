"use client";

import { useTranslations } from "next-intl";

import { AppLoading } from "@/components/ui/feedback/app-loading";

/**
 * Instant placeholder shown inside the app shell while the next route streams in. A Client
 * Component because a route `loading` file gets no locale, and reading it from the request would
 * make every page dynamic.
 */
export function AppRouteLoading() {
 const t = useTranslations("Shell.workspace");
 return (
  <div className="hanzihome-static-page flex min-h-0 flex-1 items-center justify-center">
   <AppLoading variant="page" label={t("loading")} />
  </div>
 );
}
