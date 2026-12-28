"use client";

import { useTranslations } from "next-intl";

import { Card } from "@/components/ui/layout/card";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import {
 HanziAwareText,
 HanziText,
 PinyinText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { VocabVaultToggleButton } from "@/features/hanzihome/components/lesson-overview/overview/VocabPreviewRow";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import { useVocabularyWord } from "@/features/hanzihome/vocabulary-index/useVocabularyWords";
import { RelatedWords } from "@/features/hanzihome/vocabulary-index/VocabularyWordDetail";
import { WordStrokePanel } from "@/features/hanzihome/vocabulary-index/WordStrokePanel";

import { RadicalCharacterNotes } from "./RadicalCharacterNotes";
import { RadicalEntry } from "./RadicalDetail";
import { findRadicalCharacterSet, type RadicalCharacterNote } from "./radical-character-index";
import type { RadicalCharacterSet } from "./radical-characters.schemas";
import { useRadicalCharacterIndex } from "./useRadicalCharacterIndex";

/** One explained character and, unless it was opened from there, the radical it belongs to. */
export function RadicalCharacterDetail({
 hanzi,
 openedFrom,
}: {
 hanzi: string;
 /** The id of the radical that lies below; empty for a character opened from elsewhere. */
 openedFrom: string;
}) {
 const t = useTranslations("Radicals.characterNotes");
 const index = useRadicalCharacterIndex(true);
 if (!index.data) {
  return index.isError ? (
   <Typography as="p" variant="body" tone="danger">
    {t("loadError")}
   </Typography>
  ) : (
   <AppLoading />
  );
 }

 const notes = index.data.notesByForm.get(hanzi) ?? [];
 const [mainNote] = notes;
 if (!mainNote)
  return <StudyInstructionText tone="muted">{t("characterMissing")}</StudyInstructionText>;
 if (openedFrom) {
  // The notes of two radicals may explain the same character; the learner came for this one.
  const note = notes.find(({ radical }) => radical.radicalId === openedFrom) ?? mainNote;
  return <CharacterNote note={note} />;
 }
 return (
  <div className="grid min-w-0 content-start gap-6">
   <CharacterNote note={mainNote} />
   {findRadicalCharacterSet(index.data, hanzi).map((set) => (
    <CharacterRadical key={set.order} set={set} hanzi={hanzi} />
   ))}
  </div>
 );
}

/** The note of a character, its strokes and the store words that use it. */
function CharacterNote({ note: { character, radical } }: { note: RadicalCharacterNote }) {
 const t = useTranslations("Radicals.characterNotes");
 const [stored] = useVocabularyWord(character.hanzi, true).data?.characters ?? [];
 const relatedWords = stored?.relatedWords ?? [];

 return (
  <div className="grid min-w-0 content-start gap-6">
   <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
    <HanziText as="h2" size="hero" tone="primary" weight="black" leading="none">
     <ContextualHanzi text={character.hanzi} pinyin={character.pinyin} pinyinVisible={false} />
    </HanziText>
    <div className="grid min-w-0 flex-1 gap-0.5">
     <PinyinText variant="sectionTitle" tone="accent" weight="bold">
      {character.pinyin}
     </PinyinText>
     <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
      <StudyInstructionText as="span" variant="label" tone="purple" transform="uppercase">
       {character.hanViet}
      </StudyInstructionText>
      {character.otherForms.map((form) => (
       <HanziText key={form} as="span" size="large" tone="muted" leading="none">
        {form}
       </HanziText>
      ))}
     </div>
    </div>
    <div className="flex shrink-0 items-center gap-1.5">
     <MandarinSpeakButton text={character.hanzi} actionLabel={t("listen")} />
     <VocabVaultToggleButton
      word={{
       wordId: stored?.word?.id,
       hanzi: character.hanzi,
       pinyin: character.pinyin,
       hanviet: character.hanViet,
       meaning: character.explanation,
      }}
     />
    </div>
   </div>

   <Card asChild variant="default" padding="lg">
    <section className="grid min-w-0 gap-1.5" aria-label={t("explanationHeader")}>
     <Typography as="h3" variant="sectionTitle">
      {t("explanationHeader")}
     </Typography>
     <HanziAwareText
      text={t("components", {
       components: character.components,
       radical: radical.radical,
       name: radical.hanViet,
      })}
      variant="body"
      tone="success"
     />
     <HanziAwareText text={character.explanation} variant="body" tone="default" />
    </section>
   </Card>

   <WordStrokePanel hanzi={character.hanzi} />

   {relatedWords.length > 0 ? (
    <section className="grid min-w-0 gap-2">
     <Typography as="h3" variant="sectionTitle">
      {t("relatedWords", { hanzi: character.hanzi })}
     </Typography>
     <RelatedWords words={relatedWords} />
    </section>
   ) : null}
  </div>
 );
}

/** The radical of a character with its other characters. */
function CharacterRadical({ set, hanzi }: { set: RadicalCharacterSet; hanzi: string }) {
 const t = useTranslations("Radicals.characterNotes");
 return (
  <>
   <section className="grid min-w-0 gap-3">
    <Typography as="h2" variant="sectionTitle">
     {t("radicalTitle", { radical: set.radical, name: set.hanViet })}
    </Typography>
    <RadicalEntry radicalId={set.radicalId} />
   </section>
   <RadicalCharacterNotes set={set} focusCharacter={hanzi} />
  </>
 );
}
