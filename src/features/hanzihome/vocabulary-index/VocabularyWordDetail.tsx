"use client";

import { Fragment, type ComponentProps } from "react";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/actions/chip";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { Spinner } from "@/components/ui/feedback/spinner";
import { Card } from "@/components/ui/layout/card";
import {
 HanziAwareText,
 HanziText,
 PinyinText,
 StudyInstructionText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { VocabVaultToggleButton } from "@/features/hanzihome/components/lesson-overview/overview/VocabPreviewRow";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import {
 explainedCharactersIn,
 radicalCharacterHref,
} from "@/features/hanzihome/radical-characters/radical-character-forms";
import { useRadicalCharacterIndex } from "@/features/hanzihome/radical-characters/useRadicalCharacterIndex";
import { parsePartOfSpeech } from "@/features/hanzihome/utils/part-of-speech";
import { Link } from "@/i18n/navigation";

import type {
 VocabularyWord,
 VocabularyWordCharacter,
 VocabularyWordOccurrence,
} from "./vocabulary-index";
import { VocabularyWordLink } from "./VocabularyWordLink";
import { wordPinyinKey } from "./word-key";
import { WordStrokePanel } from "./WordStrokePanel";

/** Everything about one store word: its meaning in every lesson, its strokes and its characters. */
export function VocabularyWordDetail({
 word,
 headingLevel,
}: {
 word: VocabularyWord;
 /** Of the word itself: the title of its own page, or a part of the page below a sheet. */
 headingLevel: ComponentProps<typeof HanziText>["as"];
}) {
 const t = useTranslations("Inspector.store");
 const [firstEntry] = word.entries;
 if (!firstEntry) return null;

 return (
  <div className="grid min-w-0 content-start gap-6">
   {word.entries.map((entry, index) => (
    <Fragment key={wordPinyinKey(entry.hanzi, entry.pinyin)}>
     <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
      <HanziText
       as={index === 0 ? headingLevel : "h2"}
       size="hero"
       tone="primary"
       weight="black"
       leading="none"
      >
       <ContextualHanzi text={entry.hanzi} pinyin={entry.pinyin} pinyinVisible={false} />
      </HanziText>
      <div className="grid min-w-0 flex-1 gap-0.5">
       {entry.pinyin ? (
        <PinyinText variant="sectionTitle" tone="accent" weight="bold">
         {entry.pinyin}
        </PinyinText>
       ) : null}
       {entry.hanViet ? (
        <StudyInstructionText as="span" variant="label" tone="purple" transform="uppercase">
         {entry.hanViet}
        </StudyInstructionText>
       ) : null}
      </div>
      {index === 0 ? (
       <div className="flex shrink-0 items-center gap-1.5">
        <MandarinSpeakButton text={entry.hanzi} actionLabel={t("listen")} />
        <VocabVaultToggleButton
         hanzi={entry.hanzi}
         pinyin={entry.pinyin}
         meaning={entry.occurrences[0]?.meaning || entry.hanzi}
         hanviet={entry.hanViet}
         category={entry.occurrences[0]?.pos ?? ""}
        />
       </div>
      ) : null}
     </div>

     <section className="grid min-w-0 gap-2" aria-label={t("meaningsTitle")}>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
       <Typography as="h3" variant="sectionTitle">
        {t("meaningsTitle")}
       </Typography>
       <Typography as="span" variant="bodySmall" tone="muted">
        {t("meaningsCount", { count: entry.occurrences.length })}
       </Typography>
      </div>
      <Card asChild variant="default" padding="none">
       <ul className="grid min-w-0 divide-y divide-border-subtle">
        {entry.occurrences.map((occurrence) => (
         <li
          key={`${occurrence.source.href}:${occurrence.source.label}:${occurrence.meaning}`}
          className="min-w-0 p-3 sm:px-4"
         >
          <OccurrenceRow hanzi={entry.hanzi} occurrence={occurrence} />
         </li>
        ))}
       </ul>
      </Card>
     </section>
    </Fragment>
   ))}

   <WordStrokePanel hanzi={firstEntry.hanzi} />
   <WordCharacters characters={word.characters} />
  </div>
 );
}

function OccurrenceRow({
 hanzi,
 occurrence,
}: {
 hanzi: string;
 occurrence: VocabularyWordOccurrence;
}) {
 return (
  <div className="grid min-w-0 gap-1.5">
   <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
    <HanziAwareText text={occurrence.meaning} variant="body" tone="default" weight="semibold" />
    {parsePartOfSpeech(occurrence.pos).map((tag) => (
     <Badge key={tag.key} variant="info" size="lg" casing="natural">
      {tag.vi}
     </Badge>
    ))}
   </div>
   {occurrence.examples.map((example) => (
    <div key={example.zh} className="flex min-w-0 items-start gap-1">
     <div className="grid min-w-0 flex-1 gap-0.5">
      <HanziText as="p" size="small" leading="relaxed" wrapping="preWrap">
       <ContextualHanzi text={example.zh} pinyin="" keyword={hanzi} />
      </HanziText>
      {example.vi ? (
       <TranslationText variant="bodySmall" tone="muted">
        {example.vi}
       </TranslationText>
      ) : null}
     </div>
     <MandarinSpeakButton text={example.zh} />
    </div>
   ))}
   <Link
    href={occurrence.source.href}
    prefetch={false}
    className="flex max-w-full min-w-0 items-center gap-1 justify-self-start text-sm font-medium text-success-text hover:underline"
   >
    <span className="truncate">{occurrence.source.label}</span>
    <ArrowRight className="size-3.5 shrink-0" />
   </Link>
  </div>
 );
}

function WordCharacters({ characters }: { characters: readonly VocabularyWordCharacter[] }) {
 const t = useTranslations("Inspector.store");
 if (characters.length === 0) return null;

 return (
  <section className="grid min-w-0 gap-2" aria-label={t("charactersTitle")}>
   <Typography as="h3" variant="sectionTitle">
    {t("charactersTitle")}
   </Typography>
   <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
    {characters.map((character) => (
     <li key={character.hanzi} className="min-w-0">
      <Card variant="default" padding="lg" className="grid h-full content-start gap-2">
       <CharacterNote character={character} />
       {character.relatedWords.length > 0 ? (
        <div className="grid min-w-0 gap-1.5 pt-1">
         <Typography as="p" variant="bodySmall" tone="muted">
          {t("relatedWords", { hanzi: character.hanzi })}
         </Typography>
         <RelatedWords words={character.relatedWords} />
        </div>
       ) : null}
      </Card>
     </li>
    ))}
   </ul>
  </section>
 );
}

/** Other words of the store that use the same character. */
export function RelatedWords({ words }: { words: VocabularyWordCharacter["relatedWords"] }) {
 return (
  <div className="flex min-w-0 flex-wrap gap-1.5">
   {words.map((related) => (
    <Chip key={related.hanzi} asChild size="md" className="max-w-full">
     <VocabularyWordLink hanzi={related.hanzi}>
      <HanziText as="span" size="small" weight="bold" className="shrink-0">
       {related.hanzi}
      </HanziText>
      <span className="truncate">{related.meaning}</span>
     </VocabularyWordLink>
    </Chip>
   ))}
  </div>
 );
}

/** The radical note of a character, else what the store knows of it. */
function CharacterNote({ character }: { character: VocabularyWordCharacter }) {
 const t = useTranslations("Inspector.store");
 const isExplained = explainedCharactersIn(character.hanzi).length > 0;
 const index = useRadicalCharacterIndex(isExplained);
 const [note] = index.data?.notesByForm.get(character.hanzi) ?? [];
 const { pinyin, hanViet } = note?.character ?? character;

 return (
  <>
   <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
    {isExplained ? (
     <Link
      href={radicalCharacterHref(character.hanzi)}
      prefetch={false}
      aria-label={t("openCharacter", { hanzi: character.hanzi })}
     >
      <HanziText as="span" size="card" tone="primary" weight="black" leading="none">
       {character.hanzi}
      </HanziText>
     </Link>
    ) : (
     <HanziText as="span" size="card" weight="black" leading="none">
      {character.hanzi}
     </HanziText>
    )}
    {pinyin ? (
     <PinyinText tone="accent" weight="bold">
      {pinyin}
     </PinyinText>
    ) : null}
    {hanViet ? (
     <StudyInstructionText as="span" variant="bodySmall" tone="purple" transform="uppercase">
      {hanViet}
     </StudyInstructionText>
    ) : null}
   </div>
   {note ? (
    <>
     <HanziAwareText
      text={`${note.character.components} · ${note.radical.radical} (${note.radical.hanViet})`}
      variant="bodySmall"
      tone="success"
     />
     <HanziAwareText text={note.character.explanation} variant="bodySmall" tone="default" />
    </>
   ) : isExplained && index.isPending ? (
    <Spinner />
   ) : (
    <>
     {character.meaning ? (
      <HanziAwareText text={character.meaning} variant="bodySmall" tone="default" />
     ) : null}
     {isExplained ? null : (
      <Typography as="p" variant="bodySmall" tone="muted">
       {t("characterUnexplained")}
      </Typography>
     )}
    </>
   )}
  </>
 );
}
