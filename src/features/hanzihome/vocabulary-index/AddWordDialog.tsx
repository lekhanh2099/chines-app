"use client";

import { useMemo, useState } from "react";
import { useStore } from "@tanstack/react-form";
import { Bookmark, BookmarkCheck, Check, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useAppForm } from "@/components/form";
import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Card } from "@/components/ui/layout/card";
import {
 Dialog,
 DialogBody,
 DialogContent,
 DialogFooter,
 DialogHeader,
 DialogTitle,
} from "@/components/ui/overlays/dialog";
import type { NewCustomVocabItem } from "@/features/hanzihome/hooks/learning-state-update-model";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { useStudySheet } from "@/features/hanzihome/study-sheet/study-sheet-context";
import { useCloseRequest } from "@/hooks/useCloseRequest";
import { useDebounce } from "@/hooks/useDebounce";

import { savedWordOf, type LearnerReading } from "./learner-words";
import { OwnWordFields, ownWordValues } from "./OwnWordFields";
import { suggestPinyin } from "./suggest-pinyin";
import { useLearnerWord } from "./useLearnerWords";
import { useSavedWord } from "./useSavedWord";
import { WordGist } from "./WordGist";
import { parseWordList } from "./word-list-input";

/** Adds words to the learner's part of the store: one with its details, or a pasted list. */
export function AddWordDialog({
 isOpen,
 hanzi,
 onClose,
}: {
 isOpen: boolean;
 /** The word to start with, empty for none. */
 hanzi: string;
 onClose: () => void;
}) {
 const t = useTranslations("Inspector.store.form");
 const common = useTranslations("Common.actions");
 // Asks first while a form holds text that is not saved.
 const leave = useUnsavedDraftGuard(false);
 const close = () => leave(onClose);
 useCloseRequest(isOpen, close);

 return (
  <Dialog
   open={isOpen}
   onOpenChange={(open) => {
    if (!open) close();
   }}
  >
   <DialogContent size="sm" closeLabel={common("close")} aria-describedby={undefined}>
    <DialogHeader>
     <DialogTitle>{t("addTitle")}</DialogTitle>
    </DialogHeader>
    <AddWordForms startHanzi={hanzi} onClose={onClose} />
   </DialogContent>
  </Dialog>
 );
}

/** The word as typed, with a suggested reading where the learner gave none. */
async function withPinyin(word: NewCustomVocabItem): Promise<NewCustomVocabItem> {
 return word.pinyin.trim() ? word : { ...word, pinyin: await suggestPinyin(word.hanzi) };
}

function AddWordForms({ startHanzi, onClose }: { startHanzi: string; onClose: () => void }) {
 const t = useTranslations("Inspector.store.form");
 const common = useTranslations("Common.actions");
 const { addCustomVocab } = useLearningState();
 const { openWord } = useStudySheet();
 const [isList, setIsList] = useState(false);

 const wordForm = useAppForm({
  defaultValues: ownWordValues({ hanzi: startHanzi }),
  onSubmit: async ({ value }) => {
   addCustomVocab([await withPinyin(value)]);
   toast.success(t("added", { hanzi: value.hanzi.trim() }));
   onClose();
  },
 });
 const listForm = useAppForm({
  defaultValues: { text: "" },
  onSubmit: async ({ value }) => {
   const words = await Promise.all(parseWordList(value.text).map(withPinyin));
   addCustomVocab(words);
   toast.success(t("addedList", { count: words.length }));
   onClose();
  },
 });

 const hanzi = useStore(wordForm.store, ({ values }) => values.hanzi.trim());
 const settledHanzi = useDebounce(hanzi, 300);
 const { readings } = useLearnerWord(settledHanzi, true);
 const isKnown = settledHanzi === hanzi && readings.length > 0;

 const listText = useStore(listForm.store, ({ values }) => values.text);
 const listCount = useMemo(() => parseWordList(listText).length, [listText]);

 // The written form alone is soon typed again.
 const isDescribed = useStore(wordForm.store, ({ values: { hanviet, meaning, exampleZh } }) =>
  [hanviet, meaning, exampleZh].some((text) => text.trim() !== ""),
 );
 useUnsavedDraftGuard((isDescribed && !isKnown) || listText.trim() !== "");

 return (
  <form
   noValidate
   className="flex min-h-0 flex-1 flex-col"
   onSubmit={(event) => {
    event.preventDefault();
    event.stopPropagation();
    if (isList) void listForm.handleSubmit();
    else if (!isKnown) void wordForm.handleSubmit();
   }}
  >
   <DialogBody>
    <SegmentedControl
     value={isList ? "many" : "one"}
     items={[
      { key: "one", label: t("addOne") },
      { key: "many", label: t("addMany") },
     ]}
     onChange={(kind) => setIsList(kind === "many")}
     aria-label={t("addKindAria")}
     className="w-auto justify-self-start"
    />
    {isList ? (
     <listForm.AppField name="text">
      {(field) => (
       <field.Textarea
        label={t("list")}
        quietLabel
        description={listCount > 0 ? t("listFound", { count: listCount }) : t("listHint")}
        placeholder={t("listPlaceholder")}
        rows={8}
        autoFocus
       />
      )}
     </listForm.AppField>
    ) : (
     <OwnWordFields form={wordForm} isNew>
      {isKnown ? (
       <KnownWord
        readings={readings}
        onEdit={(wordId) => {
         onClose();
         openWord(hanzi, wordId);
        }}
       />
      ) : null}
     </OwnWordFields>
    )}
   </DialogBody>
   {isKnown && !isList ? null : (
    <DialogFooter className="flex-row sm:justify-start">
     <Button type="submit" disabled={isList && listCount === 0}>
      <Check data-icon="inline-start" />
      {isList ? t("addList", { count: listCount }) : t("add")}
     </Button>
     <Button type="button" variant="ghost" onClick={onClose}>
      {common("cancel")}
     </Button>
    </DialogFooter>
   )}
  </form>
 );
}

/** Stands in for the form where the store has the word: to change or to save, not to add again. */
function KnownWord({
 readings,
 onEdit,
}: {
 readings: readonly LearnerReading[];
 onEdit: (wordId: string) => void;
}) {
 const t = useTranslations("Inspector.store.form");
 return (
  <Card variant="default" padding="md" className="grid min-w-0 gap-2.5">
   <Typography as="p" role="status" variant="label" tone="secondary">
    {t("known")}
   </Typography>
   {readings.map((reading) => (
    <div key={reading.entry.id} className="grid min-w-0 gap-2.5">
     <WordGist entry={reading.entry} />
     <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={() => onEdit(reading.entry.id)}>
       <Pencil data-icon="inline-start" />
       {t("editKnown")}
      </Button>
      {reading.stored ? <SaveKnownWord reading={reading} /> : null}
     </div>
    </div>
   ))}
  </Card>
 );
}

function SaveKnownWord({ reading: { entry } }: { reading: LearnerReading }) {
 const t = useTranslations("Inspector.store.form");
 const { isSaved, toggle } = useSavedWord(savedWordOf(entry));
 return (
  <Button
   type="button"
   variant={isSaved ? "active" : "outline"}
   aria-pressed={isSaved}
   onClick={toggle}
  >
   {isSaved ? <BookmarkCheck data-icon="inline-start" /> : <Bookmark data-icon="inline-start" />}
   {t(isSaved ? "savedKnown" : "saveKnown")}
  </Button>
 );
}
