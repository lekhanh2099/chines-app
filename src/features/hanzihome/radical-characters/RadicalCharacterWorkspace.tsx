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
import { Typography } from "@/components/ui/display/typography";
import { RadicalDetailPanel } from "@/features/hanzihome/components/RadicalDetailPanel";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { useHanziHomeCatalogQuery } from "@/features/hanzihome/hooks/useHanziHomeCatalogData";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";

import { RadicalCharacterDetail } from "./RadicalCharacterDetail";
import { RadicalCharacterNotes } from "./RadicalCharacterNotes";
import type { RadicalCharacterSet } from "./radical-characters.schemas";

const headerOwnerId = "radical-character";

/** Detail page of one explained character: its note, its radical and the radical's other characters. */
export function RadicalCharacterWorkspace({
 set,
 hanzi,
}: {
 set: RadicalCharacterSet;
 hanzi: string;
}) {
 const t = useTranslations("Radicals.characterNotes");
 const tShell = useTranslations("Shell");
 // The radical itself is catalog content; only rows that exist there are shown.
 const catalog = useHanziHomeCatalogQuery({ includeRadicals: true, enabled: set.radicalId !== "" });
 const radical = catalog.data.radicals.find((item) => item.id === set.radicalId);
 const character = set.groups
  .flatMap((group) => group.characters)
  .find((item) => [item.hanzi, ...item.otherForms].includes(hanzi));

 useEffect(() => {
  headerToolbarStore.actions.setOwnedContent(
   headerOwnerId,
   <AppHeaderBreadcrumb aria-label={t("breadcrumbAria")} className="min-w-0 max-w-full">
    <AppHeaderBreadcrumbItem className="shrink-0">
     <AppHeaderBreadcrumbLink href="/radicals">
      {tShell("navigation.items.radicals")}
     </AppHeaderBreadcrumbLink>
    </AppHeaderBreadcrumbItem>
    <AppHeaderBreadcrumbSeparator />
    <AppHeaderBreadcrumbItem className="min-w-0">
     <AppHeaderBreadcrumbPage>
      {t("sheetTitle", { radical: set.radical, name: set.hanViet })} · {hanzi}
     </AppHeaderBreadcrumbPage>
    </AppHeaderBreadcrumbItem>
   </AppHeaderBreadcrumb>,
  );
 }, [hanzi, set.hanViet, set.radical, t, tShell]);
 useEffect(() => () => headerToolbarStore.actions.clearOwnedContent(headerOwnerId), []);

 return (
  <div className="hanzihome-static-page">
   <div className="mx-auto grid w-full max-w-3xl min-w-0 content-start gap-6 pb-6">
    {character ? (
     <RadicalCharacterDetail set={set} character={character} headingLevel="h1" />
    ) : null}
    <section className="grid min-w-0 gap-3">
     <Typography as="h2" variant="sectionTitle">
      {t("radicalTitle", { radical: set.radical, name: set.hanViet })}
     </Typography>
     {radical ? (
      <RadicalDetailPanel radical={radical} editMode={false} onEdit={() => undefined} />
     ) : (
      <StudyInstructionText tone="muted">
       {set.radicalId === ""
        ? t("notInCatalog")
        : catalog.isPending
          ? t("radicalLoading")
          : t("radicalUnavailable")}
      </StudyInstructionText>
     )}
    </section>
    <RadicalCharacterNotes set={set} focusCharacter={hanzi} />
   </div>
  </div>
 );
}
