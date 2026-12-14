"use client";

import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { RadicalWorkspace } from "@/features/hanzihome/components/RadicalWorkspace";
import { HanziHomeWorkspaceMessage } from "@/features/hanzihome/components/layout/HanziHomeWorkspaceMessage";
import { useHanziHomeCatalogQuery } from "@/features/hanzihome/hooks/useHanziHomeCatalogData";
import { useHanziHomeSearchNavigationIntent } from "@/features/hanzihome/search/searchNavigationStore";

export function RadicalsPageView() {
 const tWorkspace = useTranslations("Shell.workspace");
 const searchNavigationIntent = useHanziHomeSearchNavigationIntent();
 const catalogQuery = useHanziHomeCatalogQuery({
  includeLessons: false,
  includeRadicals: true,
 });

 if (catalogQuery.isError) {
  return (
   <HanziHomeWorkspaceMessage
    eyebrow={tWorkspace("radicalsTitle")}
    title={tWorkspace("loadErrorTitle")}
    description={tWorkspace("loadErrorDescription")}
    showLibraryLink
    onRetry={() => {
     void catalogQuery.refetch();
    }}
   />
  );
 }

 if (catalogQuery.isPending) {
  return <AppLoading variant="page" />;
 }

 return (
  <div className="hanzihome-static-page hanzihome-workspace-page">
   <Typography as="h1" variant="pageTitle" className="sr-only">
    {tWorkspace("radicalsTitle")}
   </Typography>
   <div className="hanzihome-workspace-shell flex w-full max-w-full flex-col gap-2.5">
    <RadicalWorkspace
     key={searchNavigationIntent?.id ?? "radicals"}
     radicals={catalogQuery.data.radicals ?? []}
    />
   </div>
  </div>
 );
}
