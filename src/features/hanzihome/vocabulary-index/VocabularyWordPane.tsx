"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { DetailSheetPane } from "@/components/layout/workspace/detail-sheet";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { useStudySheet } from "@/features/hanzihome/study-sheet/study-sheet-context";

import { useLearnerWord } from "./useLearnerWords";
import { VocabularyWordDetail } from "./VocabularyWordDetail";
import { OwnWordEditPane, StoreWordEditPane } from "./WordEditPanes";

/**
 * One word in a sheet: to read, and in the same place to edit. Give it the word as `key`. Opened
 * with `editWordId` it is there for the edit alone, and goes away after it.
 */
export function VocabularyWordPane({
 hanzi,
 editWordId,
 isCovered,
}: {
 hanzi: string;
 /** The word whose edit form is open at once; empty to read first. */
 editWordId: string;
 isCovered: boolean;
}) {
 const t = useTranslations("Inspector.store");
 const common = useTranslations("Common.actions");
 const { back } = useStudySheet();
 const [editedId, setEditedId] = useState(editWordId);
 const word = useLearnerWord(hanzi, true);
 const edited = word.readings.find(({ entry }) => entry.id === editedId);

 if (edited) {
  const onClose = editWordId ? back : () => setEditedId("");
  return edited.stored ? (
   <StoreWordEditPane reading={edited} stored={edited.stored} onClose={onClose} />
  ) : (
   <OwnWordEditPane item={edited.ownItems[0]} onClose={onClose} />
  );
 }

 return (
  <DetailSheetPane isCovered={isCovered}>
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
