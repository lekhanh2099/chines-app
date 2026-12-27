"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";

import { useVocabularyWord } from "./useVocabularyWords";
import { VocabularyWordDetail } from "./VocabularyWordDetail";

/** Loads one store word and shows it as a part of a sheet. */
export function VocabularyWordPanel({ hanzi }: { hanzi: string }) {
 const t = useTranslations("Inspector.store");
 const common = useTranslations("Common.actions");
 const word = useVocabularyWord(hanzi, true);

 if (word.data && word.data.entries.length > 0) {
  return <VocabularyWordDetail word={word.data} headingLevel="h2" />;
 }
 if (word.data) {
  return (
   <Typography as="p" variant="body" tone="muted">
    {t("wordMissing")}
   </Typography>
  );
 }
 if (word.isError) {
  return (
   <div className="grid justify-items-start gap-3">
    <Typography as="p" variant="body" tone="danger">
     {t("loadError")}
    </Typography>
    <Button type="button" variant="outline" size="toolbar" onClick={() => void word.refetch()}>
     {common("retry")}
    </Button>
   </div>
  );
 }
 return <AppLoading />;
}
