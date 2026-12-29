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
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { useStudySheet } from "@/features/hanzihome/study-sheet/study-sheet-context";
import { StudySheetProvider } from "@/features/hanzihome/study-sheet/StudySheet";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";

import { useLearnerReadings } from "./useLearnerWords";
import type { VocabularyWord } from "./vocabulary-index";
import { VocabularyWordDetail } from "./VocabularyWordDetail";

const headerOwnerId = "vocabulary-word";

/** The page of one word, for its own address; lists show the same detail in a sheet. */
export function VocabularyWordWorkspace({ hanzi, word }: { hanzi: string; word: VocabularyWord }) {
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
   <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-1 flex-col pb-6">
    <StudySheetProvider words={[hanzi]}>
     <WordOfPage hanzi={hanzi} word={word} />
    </StudySheetProvider>
   </div>
  </div>
 );
}

function WordOfPage({ hanzi, word }: { hanzi: string; word: VocabularyWord }) {
 const t = useTranslations("Inspector.store");
 const { isLoading } = useLearningState();
 const { openWord } = useStudySheet();
 const readings = useLearnerReadings(hanzi, word.entries);

 if (readings.length > 0) {
  return (
   <VocabularyWordDetail
    readings={readings}
    characters={word.characters}
    headingLevel="h1"
    onEdit={(wordId) => openWord(hanzi, wordId)}
   />
  );
 }
 // Not in the store, but it may be a word that the learner added.
 if (isLoading) return <AppLoading variant="page" />;
 return (
  <Typography as="p" variant="body" tone="muted">
   {t("wordMissing")}
  </Typography>
 );
}
