"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { DetailSheetPane } from "@/components/layout/workspace/detail-sheet";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";

import { useLearnerWord } from "./useLearnerWords";
import { VocabularyWordDetail } from "./VocabularyWordDetail";
import { useVocabularyWordSheet } from "./vocabulary-word-sheet-context";
import { OwnWordEditPane, StoreWordEditPane } from "./WordEditPanes";

/**
 * One word in a sheet: to read, and in the same place to edit. Give it the word as `key`. Opened
 * with `editWordId` it is there for the edit alone, and leaves the sheet after it.
 */
export function VocabularyWordPane({
 hanzi,
 editWordId = "",
}: {
 hanzi: string;
 editWordId?: string;
}) {
 const t = useTranslations("Inspector.store");
 const common = useTranslations("Common.actions");
 const { closeWord } = useVocabularyWordSheet();
 const [editedId, setEditedId] = useState(editWordId);
 const word = useLearnerWord(hanzi, true);
 const edited = word.readings.find(({ entry }) => entry.id === editedId);

 if (edited) {
  const onClose = editWordId ? closeWord : () => setEditedId("");
  return edited.stored ? (
   <StoreWordEditPane reading={edited} stored={edited.stored} onClose={onClose} />
  ) : (
   <OwnWordEditPane item={edited.ownItems[0]} onClose={onClose} />
  );
 }

 return (
  <DetailSheetPane>
   {word.readings.length > 0 ? (
    <VocabularyWordDetail
     readings={word.readings}
     characters={word.characters}
     headingLevel="h2"
     onEdit={setEditedId}
    />
   ) : word.isError ? (
    <div className="grid justify-items-start gap-3">
     <Typography as="p" variant="body" tone="danger">
      {t("loadError")}
     </Typography>
     <Button type="button" variant="outline" size="toolbar" onClick={() => void word.refetch()}>
      {common("retry")}
     </Button>
    </div>
   ) : word.isPending ? (
    <AppLoading />
   ) : (
    <Typography as="p" variant="body" tone="muted">
     {t("wordMissing")}
    </Typography>
   )}
  </DetailSheetPane>
 );
}
