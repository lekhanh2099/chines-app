"use client";

import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { RadicalWorkspace } from "@/features/hanzihome/components/RadicalWorkspace";
import { HanziHomeWorkspaceMessage } from "@/features/hanzihome/components/layout/HanziHomeWorkspaceMessage";
import { useRadicals } from "@/features/hanzihome/radical-characters/useRadicals";
import { StudySheetProvider } from "@/features/hanzihome/study-sheet/StudySheet";

export function RadicalsPageView() {
 const tWorkspace = useTranslations("Shell.workspace");
 const radicalsQuery = useRadicals();

 if (radicalsQuery.isError) {
  return (
   <HanziHomeWorkspaceMessage
    eyebrow={tWorkspace("radicalsTitle")}
    title={tWorkspace("loadErrorTitle")}
    description={tWorkspace("loadErrorDescription")}
    showLibraryLink
    onRetry={() => {
     void radicalsQuery.refetch();
    }}
   />
  );
 }

 if (radicalsQuery.isPending) {
  return <AppLoading variant="page" />;
 }

 return (
  <div className="hanzihome-static-page hanzihome-workspace-page">
   <Typography as="h1" variant="pageTitle" className="sr-only">
    {tWorkspace("radicalsTitle")}
   </Typography>
   <div className="hanzihome-workspace-shell flex w-full max-w-full flex-col gap-2.5">
    <StudySheetProvider>
     <RadicalWorkspace radicals={radicalsQuery.data} />
    </StudySheetProvider>
   </div>
  </div>
 );
}
