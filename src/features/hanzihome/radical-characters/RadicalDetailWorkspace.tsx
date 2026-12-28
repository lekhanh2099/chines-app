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
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";

import { RadicalDetail } from "./RadicalDetail";
import { useRadicals } from "./useRadicals";

const headerOwnerId = "radical-detail";

/** Detail page of one radical with the explained characters that belong to it. */
export function RadicalDetailWorkspace({ radicalId }: { radicalId: string }) {
 const t = useTranslations("Radicals");
 const tShell = useTranslations("Shell");
 const radicals = useRadicals();
 const radical = radicals.data?.find((item) => item.id === radicalId);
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
      {radicals.isPending
       ? t("characterNotes.radicalLoading")
       : radicals.isError
         ? t("characterNotes.radicalUnavailable")
         : t("characterNotes.radicalMissing")}
     </StudyInstructionText>
    )}
   </div>
  </div>
 );
}
