"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import {
 DetailSheet,
 DetailSheetNeighbour,
 DetailSheetPane,
} from "@/components/layout/workspace/detail-sheet";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import { useVocabularyWord } from "./useVocabularyWords";
import { VocabularyWordPanel } from "./VocabularyWordPanel";
import { VocabularyWordSheetContext } from "./vocabulary-word-sheet-context";

/** The word on show: a place in the list, or a related word reached from that place. */
type SheetPosition = { index: number; relatedHanzi: string };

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
 const [position, setPosition] = useState<SheetPosition>({ index: 0, relatedHanzi: "" });
 const list = [...new Set(words.map((word) => word.trim()))];
 const hanzi = position.relatedHanzi || (list[position.index] ?? "");
 const activeHanzi = isOpen ? hanzi : "";

 const openWord = (word: string) => {
  const target = word.trim();
  if (isOpen) {
   setPosition({ index: position.index, relatedHanzi: target });
   return;
  }
  const index = list.indexOf(target);
  setPosition({ index, relatedHanzi: index < 0 ? target : "" });
  setIsOpen(true);
 };

 return (
  <VocabularyWordSheetContext value={{ isAvailable: true, openWord, activeHanzi }}>
   {children}
   <VocabularyWordSheet
    isOpen={isOpen}
    onOpenChange={setIsOpen}
    list={list}
    position={position}
    hanzi={hanzi}
    onSelect={(index) => setPosition({ index, relatedHanzi: "" })}
   />
  </VocabularyWordSheetContext>
 );
}

function VocabularyWordSheet({
 isOpen,
 onOpenChange,
 list,
 position,
 hanzi,
 onSelect,
}: {
 isOpen: boolean;
 onOpenChange: (open: boolean) => void;
 list: readonly string[];
 position: SheetPosition;
 hanzi: string;
 onSelect: (index: number) => void;
}) {
 const t = useTranslations("Inspector.store");
 // From a related word, "previous" leads back to the word it was opened from.
 const previousIndex = position.relatedHanzi ? position.index : position.index - 1;
 const nextIndex = position.index + 1;

 return (
  <DetailSheet
   open={isOpen}
   onOpenChange={onOpenChange}
   title={t("openWord", { hanzi })}
   position={
    position.relatedHanzi
     ? t("relatedPosition")
     : t("position", { position: position.index + 1, total: list.length })
   }
   start={
    <WordNeighbour
     hanzi={list[previousIndex] ?? ""}
     isNext={false}
     isOpen={isOpen}
     onSelect={() => onSelect(previousIndex)}
    />
   }
   end={
    <WordNeighbour
     hanzi={list[nextIndex] ?? ""}
     isNext
     isOpen={isOpen}
     onSelect={() => onSelect(nextIndex)}
    />
   }
  >
   <DetailSheetPane key={hanzi}>
    <VocabularyWordPanel hanzi={hanzi} />
   </DetailSheetPane>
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
 const word = useVocabularyWord(hanzi, isOpen);
 if (!hanzi) return null;
 const pinyin = word.data?.entries[0]?.pinyin ?? "";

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
