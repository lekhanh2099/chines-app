"use client";

import type { ReactNode } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import {
 HanziText,
 PinyinText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { PartOfSpeechLabel } from "@/features/hanzihome/components/vocab/PartOfSpeechLabel";
import { parsePartOfSpeech } from "@/features/hanzihome/utils/part-of-speech";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { CharacterNoteHint } from "@/features/hanzihome/radical-characters/CharacterNoteHint";
import { WordOccurrencesHint } from "@/features/hanzihome/vocabulary-index/WordOccurrencesHint";

/** Longer words drop a size so they stay on one line in the narrowest card. */
const LONG_WORD_LENGTH = 6;

export function VocabPreviewRow({
 hanzi,
 pinyin,
 hanviet,
 category,
 meaning,
 rawMeaning,
 rawHanviet,
 header,
 footerAction,
 children,
}: {
 hanzi: string;
 pinyin: string;
 hanviet: string;
 category: string;
 meaning: string;
 rawMeaning?: string;
 rawHanviet?: string;
 header?: ReactNode;
 /** A compact control in the action row, such as the example popover. */
 footerAction?: ReactNode;
 children?: ReactNode;
}) {
 const posTags = parsePartOfSpeech(category);
 const isLongWord = Array.from(hanzi.trim()).length > LONG_WORD_LENGTH;

 return (
  <Card variant="vocabulary" padding="sm" className="flex min-w-0 flex-col gap-1.5">
   <div data-vocab-tile className="grid min-w-0 content-start gap-0.5">
    {header ?? (
     <>
      {pinyin ? (
       <PinyinText as="span" tone="muted" scale="fine">
        {pinyin}
       </PinyinText>
      ) : null}
      <HanziText
       as="span"
       size={isLongWord ? "large" : "card"}
       weight="black"
       leading="none"
       wrapping="breakWords"
      >
       <ContextualHanzi text={hanzi} pinyin={pinyin} pinyinVisible={false} />
      </HanziText>
     </>
    )}
   </div>
   {hanviet || meaning ? (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
     {hanviet ? (
      <StudyInstructionText
       variant="caption"
       tone="muted"
       weight="semibold"
       wrapping="preWrap"
       tracking="subtle"
       transform="uppercase"
      >
       {hanviet}
      </StudyInstructionText>
     ) : null}
     {hanviet && meaning ? (
      <span aria-hidden="true" className="h-3.5 w-px self-center bg-border-default" />
     ) : null}
     {meaning ? (
      <StudyInstructionText variant="body" tone="default" weight="medium" wrapping="preWrap">
       {meaning}
      </StudyInstructionText>
     ) : null}
    </div>
   ) : null}
   <div className="mt-auto flex min-w-0 items-center justify-between gap-2 border-t border-dashed border-border-subtle pt-1.5">
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
     <PartOfSpeechLabel tags={posTags} />
    </div>
    <div className="flex shrink-0 items-center">
     <WordOccurrencesHint hanzi={hanzi} />
     <CharacterNoteHint text={hanzi} />
     {footerAction}
     <VocabVaultToggleButton
      hanzi={hanzi}
      pinyin={pinyin}
      meaning={rawMeaning || meaning || hanzi}
      hanviet={rawHanviet || hanviet}
      category={category}
     />
    </div>
   </div>
   {children}
  </Card>
 );
}

/** Saves a word to, or removes it from, the learner's own vocabulary vault. */
export function VocabVaultToggleButton({
 hanzi,
 pinyin,
 meaning,
 hanviet,
 category,
}: {
 hanzi: string;
 pinyin: string;
 meaning: string;
 hanviet: string;
 category: string;
}) {
 const t = useTranslations("Vocab.cards");
 const learning = useLearningState();
 const customVocabList = learning.state.settings.customVocab ?? [];
 const isSavedToVault = customVocabList.some((word) => word.hanzi.trim() === hanzi.trim());

 return (
  <Button
   type="button"
   variant={isSavedToVault ? "active" : "ghost"}
   size="compact"
   onClick={() =>
    learning.toggleCustomVocabByHanzi({
     hanzi,
     pinyin,
     meaning,
     hanviet: hanviet || undefined,
     pos: category || undefined,
    })
   }
   title={isSavedToVault ? t("savedInVaultTitle") : t("saveToVaultTitle")}
   aria-label={
    isSavedToVault ? t("removeFromVaultAria", { hanzi }) : t("saveToVaultAria", { hanzi })
   }
  >
   {isSavedToVault ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
  </Button>
 );
}
