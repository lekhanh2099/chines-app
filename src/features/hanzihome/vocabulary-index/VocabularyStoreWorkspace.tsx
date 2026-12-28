"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { UnifiedVocabStudyHub } from "@/features/hanzihome/components/review/UnifiedVocabStudyHub";
import type { RadicalCharacterView } from "@/features/hanzihome/radical-characters/radical-characters.schemas";

import { VocabularyStore, WHOLE_STORE, type StorePage } from "./VocabularyStore";

/** Unified vocabulary store and study hub. */
export function VocabularyStoreWorkspace(storePage: StorePage) {
 const t = useTranslations("Inspector.store");
 // Studying by lesson is the landing view; a search or page link opens the whole store.
 const [isStudyOpen, setIsStudyOpen] = useState(!storePage.query && storePage.page <= 1);
 // Kept here, so that the way over the study hub leads back to the same list.
 const [view, setView] = useState<RadicalCharacterView>("grid");
 const [filter, setFilter] = useState(WHOLE_STORE);

 const viewToggle = (
  <Button
   type="button"
   size="toolbar"
   variant="outline"
   onClick={() => setIsStudyOpen(!isStudyOpen)}
  >
   <BookOpen className={isStudyOpen ? undefined : "max-sm:hidden"} />
   {t(isStudyOpen ? "studyClose" : "studyOpen")}
  </Button>
 );

 return (
  <div className="h-full min-h-0">
   <Typography as="h1" variant="pageTitle" className="sr-only">
    {t("title")}
   </Typography>
   {isStudyOpen ? (
    <div className="h-full min-w-0 overflow-y-auto scrollbar-soft lg:overflow-hidden [--side-panel-inset:6rem]">
     <UnifiedVocabStudyHub defaultOpenInline fillHeight headerAction={viewToggle} />
    </div>
   ) : (
    <VocabularyStore
     {...storePage}
     view={view}
     onViewChange={setView}
     filter={filter}
     onFilterChange={setFilter}
     studyButton={viewToggle}
    />
   )}
  </div>
 );
}
