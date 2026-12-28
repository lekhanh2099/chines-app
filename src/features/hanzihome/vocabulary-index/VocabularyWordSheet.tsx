"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { DetailSheet, DetailSheetNeighbour } from "@/components/layout/workspace/detail-sheet";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import { useLearnerWord } from "./useLearnerWords";
import { VocabularyWordPane } from "./VocabularyWordPane";
import { VocabularyWordSheetContext } from "./vocabulary-word-sheet-context";

/** The word on show: a place in the list, or a related word reached from that place. */
type ShownWord = {
 /** The list as it was when the sheet opened; an edit may change the one on the page. */
 list: readonly string[];
 index: number;
 relatedHanzi: string;
 /** The word whose edit form is open at once; empty to read first. */
 editWordId: string;
};

/** Shows the words of the list inside `children` in a sheet over it, one after the other. */
export function VocabularyWordSheetProvider({
 words,
 children,
}: {
 /** The written forms of the list, in its order. */
 words: readonly string[];
 children: ReactNode;
}) {
 const [isOpen, setIsOpen] = useState(false);
 const [shown, setShown] = useState<ShownWord>({
  list: [],
  index: 0,
  relatedHanzi: "",
  editWordId: "",
 });
 const hanzi = shown.relatedHanzi || (shown.list[shown.index] ?? "");

 const openWord = (word: string, editWordId = "") => {
  const target = word.trim();
  if (isOpen) {
   setShown({ ...shown, relatedHanzi: target, editWordId });
   return;
  }
  const known = [...new Set(words.map((item) => item.trim()))];
  // A word from outside the list stands on its own.
  const list = known.includes(target) ? known : [target];
  setShown({ list, index: list.indexOf(target), relatedHanzi: "", editWordId });
  setIsOpen(true);
 };

 return (
  <VocabularyWordSheetContext
   value={{
    isAvailable: true,
    openWord,
    closeWord: () => setIsOpen(false),
    activeHanzi: isOpen ? hanzi : "",
   }}
  >
   {children}
   <VocabularyWordSheet
    isOpen={isOpen}
    onOpenChange={setIsOpen}
    shown={shown}
    hanzi={hanzi}
    onSelect={(index) => setShown({ ...shown, index, relatedHanzi: "", editWordId: "" })}
   />
  </VocabularyWordSheetContext>
 );
}

function VocabularyWordSheet({
 isOpen,
 onOpenChange,
 shown: { list, index, relatedHanzi, editWordId },
 hanzi,
 onSelect,
}: {
 isOpen: boolean;
 onOpenChange: (open: boolean) => void;
 shown: ShownWord;
 hanzi: string;
 onSelect: (index: number) => void;
}) {
 const t = useTranslations("Inspector.store");
 // Asks first while the edit form holds text that is not saved.
 const leaveWord = useUnsavedDraftGuard(false);
 // From a related word, "previous" leads back to the word it was opened from.
 const previousIndex = relatedHanzi ? index : index - 1;
 const nextIndex = index + 1;

 return (
  <DetailSheet
   open={isOpen}
   onOpenChange={(open) => leaveWord(() => onOpenChange(open))}
   title={t("openWord", { hanzi })}
   position={
    relatedHanzi
     ? t("relatedPosition")
     : list.length > 1
       ? t("position", { position: index + 1, total: list.length })
       : ""
   }
   start={
    <WordNeighbour
     hanzi={list[previousIndex] ?? ""}
     isNext={false}
     isOpen={isOpen}
     onSelect={() => leaveWord(() => onSelect(previousIndex))}
    />
   }
   end={
    <WordNeighbour
     hanzi={list[nextIndex] ?? ""}
     isNext
     isOpen={isOpen}
     onSelect={() => leaveWord(() => onSelect(nextIndex))}
    />
   }
  >
   <VocabularyWordPane key={`${hanzi}:${editWordId}`} hanzi={hanzi} editWordId={editWordId} />
  </DetailSheet>
 );
}

/** The word before or after the one on show. It is loaded ahead, so moving to it does not wait. */
function WordNeighbour({
 hanzi,
 isNext,
 isOpen,
 onSelect,
}: {
 hanzi: string;
 isNext: boolean;
 isOpen: boolean;
 onSelect: () => void;
}) {
 const t = useTranslations("Inspector.store");
 const { readings } = useLearnerWord(hanzi, isOpen);
 if (!hanzi) return null;
 const pinyin = readings[0]?.entry.pinyin ?? "";

 return (
  <DetailSheetNeighbour
   label={t(isNext ? "openNext" : "openPrevious", { hanzi })}
   isNext={isNext}
   onSelect={onSelect}
  >
   <HanziText as="span" size="small" weight="bold" className="truncate">
    {hanzi}
   </HanziText>
   {pinyin ? (
    <span className="hidden min-w-0 truncate md:inline">
     <PinyinText as="span" tone="muted" scale="fine">
      {pinyin}
     </PinyinText>
    </span>
   ) : null}
  </DetailSheetNeighbour>
 );
}
