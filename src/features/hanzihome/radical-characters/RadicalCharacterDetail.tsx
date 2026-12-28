"use client";

import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";

import { Card } from "@/components/ui/layout/card";
import { Typography } from "@/components/ui/display/typography";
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

import type { RadicalCharacter, RadicalCharacterSet } from "./radical-characters.schemas";

/** One explained character: its note, its strokes and the store words that use it. */
export function RadicalCharacterDetail({
 set,
 character,
 headingLevel,
}: {
 set: Pick<RadicalCharacterSet, "radical" | "hanViet">;
 character: RadicalCharacter;
 headingLevel: ComponentProps<typeof HanziText>["as"];
}) {
 const t = useTranslations("Radicals.characterNotes");
 const [stored] = useVocabularyWord(character.hanzi, true).data?.characters ?? [];
 const relatedWords = stored?.relatedWords ?? [];

 return (
  <div className="grid min-w-0 content-start gap-6">
   <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
    <HanziText as={headingLevel} size="hero" tone="primary" weight="black" leading="none">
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
       radical: set.radical,
       name: set.hanViet,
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
