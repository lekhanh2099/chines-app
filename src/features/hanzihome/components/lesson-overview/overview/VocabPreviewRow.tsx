"use client";

import type { ReactNode } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import {
 HanziText,
 PinyinText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { PartOfSpeechLabel } from "@/features/hanzihome/components/vocab/PartOfSpeechLabel";
import { parsePartOfSpeech } from "@/features/hanzihome/utils/part-of-speech";
import type { NewCustomVocabItem } from "@/features/hanzihome/hooks/learning-state-update-model";
import { useWordEdits } from "@/features/hanzihome/hooks/useLearningState";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { CharacterNoteHint } from "@/features/hanzihome/radical-characters/CharacterNoteHint";
import type { PlacedWord } from "@/features/hanzihome/static-json/textbook-catalog";
import { EditWordButton } from "@/features/hanzihome/vocabulary-index/EditWordButton";
import { isEditedPlace } from "@/features/hanzihome/vocabulary-index/learner-words";
import { useSavedWord } from "@/features/hanzihome/vocabulary-index/useSavedWord";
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
 place,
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
 /** Where the content teaches the word; absent for a word that is not of the shared store. */
 place?: Pick<PlacedWord, "id" | "wordId" | "words">;
 header?: ReactNode;
 /** A compact control in the action row, such as the example popover. */
 footerAction?: ReactNode;
 children?: ReactNode;
}) {
 const t = useTranslations("Vocab.cards");
 const edits = useWordEdits();
 const posTags = parsePartOfSpeech(category);
 const isLongWord = Array.from(hanzi.trim()).length > LONG_WORD_LENGTH;
 // A row that teaches several words is saved and edited by its first one.
 const [firstWord] = place?.words ?? [];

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
    <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
     <PartOfSpeechLabel tags={posTags} />
     {place && isEditedPlace(place, edits) ? (
      <>
       {posTags.length > 0 ? (
        <Typography as="span" variant="bodySmall" tone="warning" aria-hidden="true">
         ·
        </Typography>
       ) : null}
       <Typography as="span" variant="bodySmall" tone="warning" weight="semibold">
        {t("edited")}
       </Typography>
      </>
     ) : null}
    </div>
    <div className="flex shrink-0 items-center">
     <WordOccurrencesHint hanzi={hanzi} />
     <CharacterNoteHint text={hanzi} />
     {footerAction}
     {place ? <EditWordButton hanzi={hanzi} wordId={place.wordId} /> : null}
     <VocabVaultToggleButton
      word={{
       wordId: place?.wordId,
       placeId: place?.id,
       hanzi: firstWord?.hanzi ?? hanzi,
       pinyin: firstWord?.pinyin ?? pinyin,
       hanviet: firstWord?.hanviet ?? (rawHanviet || hanviet),
       meaning: rawMeaning || meaning || hanzi,
       pos: category,
      }}
     />
    </div>
   </div>
   {children}
  </Card>
 );
}

/** Saves a word to, or takes it out of, the learner's own words. */
export function VocabVaultToggleButton({ word }: { word: NewCustomVocabItem }) {
 const t = useTranslations("Vocab.cards");
 const { isSaved, toggle } = useSavedWord(word);
 const { hanzi } = word;

 return (
  <Button
   type="button"
   variant={isSaved ? "active" : "ghost"}
   size="compact"
   onClick={toggle}
   title={isSaved ? t("savedInVaultTitle") : t("saveToVaultTitle")}
   aria-label={isSaved ? t("removeFromVaultAria", { hanzi }) : t("saveToVaultAria", { hanzi })}
  >
   {isSaved ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
  </Button>
 );
}
