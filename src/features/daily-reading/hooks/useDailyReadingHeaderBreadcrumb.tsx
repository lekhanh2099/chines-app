"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import {
 AppHeaderBreadcrumb,
 AppHeaderBreadcrumbItem,
 AppHeaderBreadcrumbLink,
 AppHeaderBreadcrumbPage,
 AppHeaderBreadcrumbSeparator,
} from "@/components/layout/header/app-header-breadcrumb";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";
import type { findDailyReading } from "@/features/daily-reading/components/daily-reading-library-utils";

/** Publishes the Daily Reading article breadcrumb into the app header toolbar. */
export function useDailyReadingHeaderBreadcrumb(reading: ReturnType<typeof findDailyReading>) {
 const t = useTranslations("DailyReading");
 const params = new URLSearchParams(useSearchParams().toString());
 params.delete("generated");
 const fromNews = params.get("view") === "news";
 const fromActivity = params.get("view") === "activity";
 const href = params.size > 0 ? `/daily-reading?${params.toString()}` : "/daily-reading";
 const label = fromNews
  ? t("news.title")
  : fromActivity
    ? t("library.tabs.activity")
    : t("header.title");
 useEffect(() => {
  if (reading === null) return;
  const content = (
   <AppHeaderBreadcrumb
    aria-label={t("library.tabs.aria")}
    className="min-w-0 max-w-[min(44rem,78vw)]"
   >
    <AppHeaderBreadcrumbItem className="hidden md:flex">
     <AppHeaderBreadcrumbLink href={href} title={label}>
      {label}
     </AppHeaderBreadcrumbLink>
    </AppHeaderBreadcrumbItem>
    <AppHeaderBreadcrumbSeparator className="hidden md:flex" />
    <AppHeaderBreadcrumbItem className="min-w-0 flex-1 truncate">
     <AppHeaderBreadcrumbPage title={reading.article.titleZh}>
      {reading.article.titleZh}
     </AppHeaderBreadcrumbPage>
    </AppHeaderBreadcrumbItem>
   </AppHeaderBreadcrumb>
  );
  headerToolbarStore.actions.setOwnedContent("daily-reading-view", content);
  return () => {
   headerToolbarStore.actions.clearOwnedContent("daily-reading-view");
  };
 }, [href, label, reading, t]);
}
