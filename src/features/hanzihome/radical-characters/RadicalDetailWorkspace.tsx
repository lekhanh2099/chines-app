"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";

import {
 AppHeaderBreadcrumb,
 AppHeaderBreadcrumbItem,
 AppHeaderBreadcrumbLink,
 AppHeaderBreadcrumbPage,
 AppHeaderBreadcrumbSeparator,
} from "@/components/layout/header/app-header-breadcrumb";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { useHanziHomeCatalogQuery } from "@/features/hanzihome/hooks/useHanziHomeCatalogData";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";

import { RadicalDetail } from "./RadicalDetail";

const headerOwnerId = "radical-detail";

/** Detail page of one catalog radical with the explained characters that belong to it. */
export function RadicalDetailWorkspace({ radicalId }: { radicalId: string }) {
 const t = useTranslations("Radicals");
 const tShell = useTranslations("Shell");
 const catalog = useHanziHomeCatalogQuery({ includeRadicals: true });
 const radical = catalog.data.radicals.find((item) => item.id === radicalId);
 const title = radical ? `${radical.radical} · ${radical.nameVi || t("unnamed")}` : "";

 useEffect(() => {
  headerToolbarStore.actions.setOwnedContent(
   headerOwnerId,
   <AppHeaderBreadcrumb
    aria-label={t("characterNotes.breadcrumbAria")}
    className="min-w-0 max-w-full"
   >
    <AppHeaderBreadcrumbItem className="shrink-0">
     <AppHeaderBreadcrumbLink href="/radicals">
      {tShell("navigation.items.radicals")}
     </AppHeaderBreadcrumbLink>
    </AppHeaderBreadcrumbItem>
    {title ? (
     <>
      <AppHeaderBreadcrumbSeparator />
      <AppHeaderBreadcrumbItem className="min-w-0">
       <AppHeaderBreadcrumbPage>{title}</AppHeaderBreadcrumbPage>
      </AppHeaderBreadcrumbItem>
     </>
    ) : null}
   </AppHeaderBreadcrumb>,
  );
 }, [t, tShell, title]);
 useEffect(() => () => headerToolbarStore.actions.clearOwnedContent(headerOwnerId), []);

 return (
  <div className="hanzihome-static-page">
   <div className="mx-auto w-full max-w-3xl min-w-0 pb-6">
    {radical ? (
     <RadicalDetail radical={radical} />
    ) : (
     <StudyInstructionText tone="muted">
      {catalog.isPending
       ? t("characterNotes.radicalLoading")
       : catalog.isError
         ? t("characterNotes.radicalUnavailable")
         : t("characterNotes.radicalMissing")}
     </StudyInstructionText>
    )}
   </div>
  </div>
 );
}
