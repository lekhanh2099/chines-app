"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/overlays/dialog";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { useCloseRequest } from "@/hooks/useCloseRequest";
import { useSheetDrag } from "@/hooks/useSheetDrag";

import { useVocabularyWord } from "./useVocabularyWords";
import { VocabularyWordDetail } from "./VocabularyWordDetail";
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
 const common = useTranslations("Common.actions");
 const { contentRef, dragHandlers } = useSheetDrag(() => onOpenChange(false));
 const word = useVocabularyWord(hanzi, isOpen);
 // From a related word, "previous" leads back to the word it was opened from.
 const previousIndex = position.relatedHanzi ? position.index : position.index - 1;
 const nextIndex = position.index + 1;
 useCloseRequest(isOpen, () => onOpenChange(false));

 return (
  <Dialog open={isOpen} onOpenChange={onOpenChange}>
   <DialogContent
    ref={contentRef}
    placement="sideSheet"
    showCloseButton={false}
    aria-describedby={undefined}
   >
    <DialogTitle className="sr-only">{t("openWord", { hanzi })}</DialogTitle>
    <div
     aria-hidden="true"
     className="flex shrink-0 touch-none justify-center pt-2 pb-3 md:hidden"
     {...dragHandlers}
    >
     <div className="h-1 w-10 rounded-full bg-border-strong" />
    </div>
    <div className="flex shrink-0 items-center gap-1 border-b border-border-subtle px-2 pb-2 md:px-3 md:py-2">
     <div className="flex min-w-0 flex-1 justify-start">
      <SheetNeighbour
       hanzi={list[previousIndex] ?? ""}
       isNext={false}
       isOpen={isOpen}
       onSelect={() => onSelect(previousIndex)}
      />
     </div>
     <Typography
      as="p"
      variant="bodySmall"
      tone="muted"
      aria-live="polite"
      className="shrink-0 tabular-nums"
     >
      {position.relatedHanzi
       ? t("relatedPosition")
       : t("position", { position: position.index + 1, total: list.length })}
     </Typography>
     <div className="flex min-w-0 flex-1 justify-end">
      <SheetNeighbour
       hanzi={list[nextIndex] ?? ""}
       isNext
       isOpen={isOpen}
       onSelect={() => onSelect(nextIndex)}
      />
     </div>
     <DialogClose asChild>
      <Button type="button" variant="ghost" size="icon" aria-label={common("close")}>
       <X />
      </Button>
     </DialogClose>
    </div>
    {/* Every word starts from its top. */}
    <div
     key={hanzi}
     className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 scrollbar-soft md:p-6"
    >
     {word.data && word.data.entries.length > 0 ? (
      <VocabularyWordDetail word={word.data} headingLevel="h2" />
     ) : word.data ? (
      <Typography as="p" variant="body" tone="muted">
       {t("wordMissing")}
      </Typography>
     ) : word.isError ? (
      <div className="grid justify-items-start gap-3">
       <Typography as="p" variant="body" tone="danger">
        {t("loadError")}
       </Typography>
       <Button type="button" variant="outline" size="toolbar" onClick={() => void word.refetch()}>
        {common("retry")}
       </Button>
      </div>
     ) : (
      <AppLoading />
     )}
    </div>
   </DialogContent>
  </Dialog>
 );
}

/** The word before or after the one on show. It is loaded ahead, so moving to it does not wait. */
function SheetNeighbour({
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
  <Button
   type="button"
   variant="ghost"
   size="touch"
   className="min-w-0"
   aria-label={t(isNext ? "openNext" : "openPrevious", { hanzi })}
   onClick={onSelect}
  >
   {isNext ? null : <ChevronLeft data-icon="inline-start" />}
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
   {isNext ? <ChevronRight data-icon="inline-end" /> : null}
  </Button>
 );
}
