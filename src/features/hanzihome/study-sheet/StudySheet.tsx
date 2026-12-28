"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";

import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import {
 DetailSheet,
 DetailSheetNeighbour,
 DetailSheetPane,
} from "@/components/layout/workspace/detail-sheet";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { radicalForms } from "@/features/hanzihome/components/radical-workspace-utils";
import { RadicalCharacterDetail } from "@/features/hanzihome/radical-characters/RadicalCharacterDetail";
import { RadicalDetail } from "@/features/hanzihome/radical-characters/RadicalDetail";
import { useRadicalCharacterIndex } from "@/features/hanzihome/radical-characters/useRadicalCharacterIndex";
import { useRadicals } from "@/features/hanzihome/radical-characters/useRadicals";
import { useLearnerWord } from "@/features/hanzihome/vocabulary-index/useLearnerWords";
import { VocabularyWordPane } from "@/features/hanzihome/vocabulary-index/VocabularyWordPane";

import { StudySheetContext, type StudySheetItem } from "./study-sheet-context";

const noWords: readonly string[] = [];
const noItems: readonly StudySheetItem[] = [];

/**
 * Shows the radicals, characters and words that `children` lead to in one sheet over the page. An
 * item opened from another one lies over it, so every step has a way back.
 */
export function StudySheetProvider({
 words = noWords,
 children,
}: {
 /** The written forms of the word list on the page, in its order. */
 words?: readonly string[];
 children: ReactNode;
}) {
 const [isOpen, setIsOpen] = useState(false);
 // The first one was opened from the page, the last one is on show. They stay as they were while
 // the sheet closes, and an edit may change the list on the page without changing theirs.
 const [items, setItems] = useState(noItems);
 const item = items.at(-1);

 const open = (
  kind: StudySheetItem["kind"],
  id: string,
  list: readonly string[],
  editWordId = "",
 ) => {
  const below = isOpen ? items : noItems;
  const known = below.findIndex((shown) => shown.kind === kind && shown.id === id);
  // One that already lies below is shown again, instead of a second time on top.
  setItems(
   known < 0
    ? [...below, { kind, id, list: list.includes(id) ? list : [id], editWordId }]
    : below.slice(0, known + 1),
  );
  setIsOpen(true);
 };
 const back = () => {
  if (items.length > 1) setItems(items.slice(0, -1));
  else setIsOpen(false);
 };

 return (
  <StudySheetContext
   value={{
    isAvailable: true,
    openRadical: (radicalId, list) => open("radical", radicalId, list),
    openCharacter: (hanzi, list) => open("character", hanzi, list),
    openWord: (hanzi, editWordId) => {
     // Only the list of the page has an order to go through; a related word stands on its own.
     const list = isOpen ? noWords : [...new Set(words.map((word) => word.trim()))];
     open("word", hanzi.trim(), list, editWordId);
    },
    back,
   }}
  >
   {children}
   {item ? (
    <StudySheet
     items={items}
     item={item}
     isOpen={isOpen}
     onOpenChange={setIsOpen}
     onBack={back}
     onSelect={(id) => setItems([...items.slice(0, -1), { ...item, id, editWordId: "" }])}
    />
   ) : null}
  </StudySheetContext>
 );
}

function StudySheet({
 items,
 item,
 isOpen,
 onOpenChange,
 onBack,
 onSelect,
}: {
 items: readonly StudySheetItem[];
 /** The last of `items`. */
 item: StudySheetItem;
 isOpen: boolean;
 onOpenChange: (open: boolean) => void;
 onBack: () => void;
 onSelect: (id: string) => void;
}) {
 const t = useTranslations("StudySheet");
 // Asks first while the edit form of a word holds text that is not saved.
 const leave = useUnsavedDraftGuard(false);
 const { form } = useItemName(item, isOpen);
 const { kind, id, list } = item;
 const position = list.indexOf(id);
 const below = items.at(-2);
 const title = t("title", { kind, name: form });

 const neighbour = (neighbourId: string, isNext: boolean) =>
  neighbourId ? (
   <Neighbour
    kind={kind}
    id={neighbourId}
    isNext={isNext}
    // Beside the way back there is no room for a name.
    isNamed={!below}
    isOpen={isOpen}
    onSelect={() => leave(() => onSelect(neighbourId))}
   />
  ) : null;
 const previous = neighbour(list[position - 1] ?? "", false);
 const next = neighbour(list[position + 1] ?? "", true);

 return (
  <DetailSheet
   open={isOpen}
   onOpenChange={(open) => leave(() => onOpenChange(open))}
   onBack={() => leave(onBack)}
   title={title}
   position={
    list.length > 1 ? t("position", { kind, position: position + 1, total: list.length }) : title
   }
   start={
    below ? <BackButton item={below} isOpen={isOpen} onBack={() => leave(onBack)} /> : previous
   }
   end={
    below ? (
     <>
      {previous}
      {next}
     </>
    ) : (
     next
    )
   }
  >
   {items.map((shown, index) => (
    <ItemPane
     key={`${index}:${shown.kind}:${shown.id}:${shown.editWordId}`}
     item={shown}
     below={items[index - 1]}
     isCovered={shown !== item}
    />
   ))}
  </DetailSheet>
 );
}

function ItemPane({
 item: { kind, id, editWordId },
 below,
 isCovered,
}: {
 item: StudySheetItem;
 below?: StudySheetItem;
 isCovered: boolean;
}) {
 if (kind === "word") {
  return <VocabularyWordPane hanzi={id} editWordId={editWordId} isCovered={isCovered} />;
 }
 return (
  <DetailSheetPane isCovered={isCovered}>
   {kind === "radical" ? (
    <RadicalDetail radicalId={id} />
   ) : (
    <RadicalCharacterDetail hanzi={id} openedFrom={below?.kind === "radical" ? below.id : ""} />
   )}
  </DetailSheetPane>
 );
}

/** How an item is written, its reading or name beside that, and what a button calls it. */
function useItemName({ kind, id }: Pick<StudySheetItem, "kind" | "id">, isNeeded: boolean) {
 const t = useTranslations("Radicals");
 const radicals = useRadicals(isNeeded && kind === "radical");
 const characters = useRadicalCharacterIndex(isNeeded && kind === "character");
 const word = useLearnerWord(id, isNeeded && kind === "word");

 if (kind === "radical") {
  const radical = radicals.data?.find((listed) => listed.id === id);
  const [form = ""] = radicalForms(radical?.radical ?? "");
  const name = radical?.nameVi || t("unnamed");
  return { form, note: name, label: name };
 }
 const [character] = characters.data?.notesByForm.get(id) ?? [];
 const pinyin = kind === "character" ? character?.character.pinyin : word.readings[0]?.entry.pinyin;
 return { form: id, note: pinyin ?? "", label: id };
}

/** The written form, with the reading or name beside it where there is room. */
function ItemName({
 kind,
 form,
 note,
}: Pick<StudySheetItem, "kind"> & Pick<ReturnType<typeof useItemName>, "form" | "note">) {
 return (
  <>
   <HanziText as="span" size="small" weight="bold" className="truncate">
    {form}
   </HanziText>
   {note ? (
    <span className="hidden min-w-0 truncate md:inline">
     {kind === "radical" ? (
      <Typography as="span" variant="bodySmall" tone="muted">
       {note}
      </Typography>
     ) : (
      <PinyinText as="span" tone="muted" scale="fine">
       {note}
      </PinyinText>
     )}
    </span>
   ) : null}
  </>
 );
}

/** The item before or after the one on show. It is loaded ahead, so moving to it does not wait. */
function Neighbour({
 kind,
 id,
 isNext,
 isNamed,
 isOpen,
 onSelect,
}: Pick<StudySheetItem, "kind" | "id"> & {
 isNext: boolean;
 isNamed: boolean;
 isOpen: boolean;
 onSelect: () => void;
}) {
 const t = useTranslations("StudySheet");
 const { form, note, label } = useItemName({ kind, id }, isOpen);
 return (
  <DetailSheetNeighbour
   label={t(isNext ? "next" : "previous", { kind, name: label })}
   isNext={isNext}
   onSelect={onSelect}
  >
   {isNamed ? <ItemName kind={kind} form={form} note={note} /> : null}
  </DetailSheetNeighbour>
 );
}

/** Back to what lies below, where the learner left it. */
function BackButton({
 item,
 isOpen,
 onBack,
}: {
 item: StudySheetItem;
 isOpen: boolean;
 onBack: () => void;
}) {
 const t = useTranslations("StudySheet");
 const { form, note, label } = useItemName(item, isOpen);
 return (
  <Button
   type="button"
   variant="ghost"
   size="touch"
   className="min-w-0"
   aria-label={t("backTo", { name: label })}
   onClick={onBack}
  >
   <ArrowLeft data-icon="inline-start" />
   <ItemName kind={item.kind} form={form} note={note} />
  </Button>
 );
}
