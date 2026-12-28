"use client";

import { useId, type ReactNode } from "react";
import { useStore } from "@tanstack/react-form";
import { Check, RotateCcw, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { useAppForm } from "@/components/form";
import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { DetailSheetPane } from "@/components/layout/workspace/detail-sheet";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import type { CustomVocabItem } from "@/features/hanzihome/types";

import type { LearnerReading } from "./learner-words";
import { OwnWordFields, ownWordValues } from "./OwnWordFields";
import { useOwnWordDelete } from "./useSavedWord";
import { useVocabularyWordSheet } from "./vocabulary-word-sheet-context";
import type { VocabularyWordEntry } from "./vocabulary-index";

/** A form over the word on show, with its actions pinned below it. */
function WordFormPane({
 isDirty,
 onSubmit,
 onCancel,
 sideAction,
 children,
}: {
 /** Leaving the word asks first. */
 isDirty: boolean;
 onSubmit: () => void;
 onCancel: () => void;
 /** The action at the far end, away from saving. */
 sideAction: ReactNode;
 children: ReactNode;
}) {
 const common = useTranslations("Common.actions");
 const formId = useId();
 useUnsavedDraftGuard(isDirty);

 return (
  <DetailSheetPane
   footer={
    <div className="flex flex-wrap items-center gap-2">
     <Button type="submit" form={formId}>
      <Check data-icon="inline-start" />
      {common("save")}
     </Button>
     <Button type="button" variant="ghost" onClick={onCancel}>
      {common("cancel")}
     </Button>
     <div className="ml-auto">{sideAction}</div>
    </div>
   }
  >
   <form
    id={formId}
    noValidate
    className="grid min-w-0 gap-4"
    onSubmit={(event) => {
     event.preventDefault();
     event.stopPropagation();
     onSubmit();
    }}
   >
    {children}
   </form>
  </DetailSheetPane>
 );
}

/** Edits a store word: its reading once for every place that has it, its meaning place by place. */
export function StoreWordEditPane({
 reading: { entry },
 stored,
 onClose,
}: {
 reading: LearnerReading;
 stored: VocabularyWordEntry;
 onClose: () => void;
}) {
 const t = useTranslations("Inspector.store");
 const learning = useLearningState();
 // A radical note explains the character; it is no meaning that a lesson gives the word.
 const places = entry.occurrences.filter((occurrence) => !occurrence.isCharacterNote);
 const storedMeanings = new Map(stored.occurrences.map(({ id, meaning }) => [id, meaning]));
 const form = useAppForm({
  defaultValues: {
   pinyin: entry.pinyin,
   hanViet: entry.hanViet,
   meanings: places.map(({ meaning }) => meaning),
  },
  onSubmit: ({ value, formApi }) => {
   if (!formApi.state.isDefaultValue) {
    learning.editWord(stored, {
     ...value,
     meanings: new Map(places.map(({ id }, index) => [id, value.meanings[index]])),
    });
   }
   onClose();
  },
 });
 const isDirty = useStore(form.store, (state) => !state.isDefaultValue);

 // An empty field reads as the store has it, and says so in its placeholder. What the learner
 // typed themselves has nothing to go back to.
 const isChanged = (text: string, original = text) => !["", original.trim()].includes(text.trim());
 const hasChanges = useStore(
  form.store,
  ({ values }) =>
   isChanged(values.pinyin, stored.pinyin) ||
   isChanged(values.hanViet, stored.hanViet) ||
   places.some(({ id }, index) => isChanged(values.meanings[index], storedMeanings.get(id))),
 );
 const restore = () => {
  form.setFieldValue("pinyin", stored.pinyin);
  form.setFieldValue("hanViet", stored.hanViet);
  form.setFieldValue("meanings", (meanings) =>
   places.map(({ id }, index) => storedMeanings.get(id) ?? meanings[index]),
  );
 };

 return (
  <WordFormPane
   isDirty={isDirty}
   onSubmit={() => void form.handleSubmit()}
   onCancel={onClose}
   sideAction={
    hasChanges ? (
     <Button type="button" variant="ghost" onClick={restore}>
      <RotateCcw data-icon="inline-start" />
      {t("form.restore")}
     </Button>
    ) : null
   }
  >
   <HanziText as="h2" size="hero" tone="primary" weight="black" leading="none">
    {entry.hanzi}
   </HanziText>
   <div className="grid min-w-0 gap-2">
    <div className="grid min-w-0 grid-cols-2 items-start gap-3">
     <form.AppField name="pinyin">
      {(field) => (
       <field.TextField
        label={t("form.pinyin")}
        quietLabel
        placeholder={stored.pinyin}
        autoComplete="off"
       />
      )}
     </form.AppField>
     <form.AppField name="hanViet">
      {(field) => (
       <field.TextField
        label={t("form.hanViet")}
        quietLabel
        placeholder={stored.hanViet}
        autoComplete="off"
       />
      )}
     </form.AppField>
    </div>
    {entry.occurrences.length > 1 ? (
     <Typography as="p" variant="bodySmall" tone="muted">
      {t("form.sharedReading", { count: entry.occurrences.length })}
     </Typography>
    ) : null}
   </div>
   {places.length > 0 ? (
    <section className="grid min-w-0 gap-3" aria-label={t("meaningsTitle")}>
     <Typography as="h3" variant="sectionTitle">
      {t("meaningsTitle")}
     </Typography>
     {places.map(({ id, source }, index) => (
      <form.AppField key={id} name={`meanings[${index}]`}>
       {(field) => (
        <field.TextField
         label={source.label}
         quietLabel
         placeholder={storedMeanings.get(id)}
         autoComplete="off"
        />
       )}
      </form.AppField>
     ))}
    </section>
   ) : null}
  </WordFormPane>
 );
}

/** Edits or deletes a word that only the learner has. */
export function OwnWordEditPane({ item, onClose }: { item: CustomVocabItem; onClose: () => void }) {
 const t = useTranslations("Inspector.store");
 const learning = useLearningState();
 const deleteOwnWord = useOwnWordDelete();
 const { closeWord } = useVocabularyWordSheet();
 const form = useAppForm({
  defaultValues: ownWordValues(item),
  onSubmit: ({ value, formApi }) => {
   if (!formApi.state.isDefaultValue) learning.updateCustomVocab(item.id, value);
   // Under another written form it is no longer the word on show.
   if (value.hanzi.trim() === item.hanzi) onClose();
   else closeWord();
  },
 });
 const isDirty = useStore(form.store, (state) => !state.isDefaultValue);

 return (
  <WordFormPane
   isDirty={isDirty}
   onSubmit={() => void form.handleSubmit()}
   onCancel={onClose}
   sideAction={
    <Button
     type="button"
     variant="ghost"
     onClick={() => {
      deleteOwnWord(item);
      closeWord();
     }}
    >
     <Trash2 data-icon="inline-start" />
     {t("form.delete")}
    </Button>
   }
  >
   <OwnWordFields form={form} isNew={false} />
  </WordFormPane>
 );
}
