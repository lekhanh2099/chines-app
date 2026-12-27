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
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";

import type { VocabularyWord } from "./vocabulary-index";
import { VocabularyWordDetail } from "./VocabularyWordDetail";

const headerOwnerId = "vocabulary-word";

/** The page of one store word, for its own address; lists show the same detail in a sheet. */
export function VocabularyWordWorkspace({ word }: { word: VocabularyWord }) {
 const hanzi = word.entries[0]?.hanzi ?? "";
 const t = useTranslations("Inspector.store");
 const tShell = useTranslations("Shell");

 useEffect(() => {
  headerToolbarStore.actions.setOwnedContent(
   headerOwnerId,
   <AppHeaderBreadcrumb aria-label={t("breadcrumbAria")} className="min-w-0 max-w-full">
    <AppHeaderBreadcrumbItem className="shrink-0">
     <AppHeaderBreadcrumbLink href="/inspector">
      {tShell("navigation.items.inspector")}
     </AppHeaderBreadcrumbLink>
    </AppHeaderBreadcrumbItem>
    <AppHeaderBreadcrumbSeparator />
    <AppHeaderBreadcrumbItem className="min-w-0">
     <AppHeaderBreadcrumbPage>{hanzi}</AppHeaderBreadcrumbPage>
    </AppHeaderBreadcrumbItem>
   </AppHeaderBreadcrumb>,
  );
 }, [hanzi, t, tShell]);
 useEffect(() => () => headerToolbarStore.actions.clearOwnedContent(headerOwnerId), []);

 return (
  <div className="hanzihome-static-page">
   <div className="mx-auto w-full max-w-3xl min-w-0 pb-6">
    <VocabularyWordDetail word={word} headingLevel="h1" />
   </div>
  </div>
 );
}
