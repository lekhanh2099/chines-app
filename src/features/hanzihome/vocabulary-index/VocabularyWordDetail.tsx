"use client";

import { Fragment, type ComponentProps } from "react";
import { ArrowRight, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

import { useClientSession } from "@/components/providers/QueryProvider";
import { Button } from "@/components/ui/actions/button";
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
import { useWordEdits } from "@/features/hanzihome/hooks/useLearningState";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import { explainedCharactersIn } from "@/features/hanzihome/radical-characters/radical-character-forms";
import { RadicalCharacterLink } from "@/features/hanzihome/radical-characters/RadicalCharacterLink";
import { useRadicalCharacterIndex } from "@/features/hanzihome/radical-characters/useRadicalCharacterIndex";
import { parsePartOfSpeech } from "@/features/hanzihome/utils/part-of-speech";
import { Link } from "@/i18n/navigation";

import { editVocabularyEntry, savedWordOf, type LearnerReading } from "./learner-words";
import type { VocabularyWordCharacter, VocabularyWordOccurrence } from "./vocabulary-index";
import { VocabularyWordLink } from "./VocabularyWordLink";
import { WordStrokePanel } from "./WordStrokePanel";

/** Everything about one word: its meaning in every place, its strokes and its characters. */
export function VocabularyWordDetail({
 readings,
 characters,
 headingLevel,
 onEdit,
}: {
 readings: readonly LearnerReading[];
 characters: readonly VocabularyWordCharacter[];
 /** Of the word itself: the title of its own page, or a part of the page below a sheet. */
 headingLevel: ComponentProps<typeof HanziText>["as"];
 /** Opens the edit form of the word with this id. */
 onEdit: (wordId: string) => void;
}) {
 const t = useTranslations("Inspector.store");
 const [first] = readings;
 if (!first) return null;

 return (
  <div className="grid min-w-0 content-start gap-6">
   {readings.map(({ entry, stored }, index) => (
    <Fragment key={entry.id}>
     <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-4">
      <HanziText
       as={index === 0 ? headingLevel : "h2"}
       size="hero"
       tone="primary"
       weight="black"
       leading="none"
      >
       <ContextualHanzi text={entry.hanzi} pinyin={entry.pinyin} pinyinVisible={false} />
      </HanziText>
      {/* Goes to the next line where its longest word has no room. */}
      <div className="grid min-w-min flex-1 gap-0.5">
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
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
       {index === 0 ? <MandarinSpeakButton text={entry.hanzi} actionLabel={t("listen")} /> : null}
       <EditButton hanzi={entry.hanzi} onEdit={() => onEdit(entry.id)} />
       {stored ? <VocabVaultToggleButton word={savedWordOf(entry)} /> : null}
      </div>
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
         <li key={occurrence.id} className="min-w-0 p-3 sm:px-4">
          <OccurrenceRow hanzi={entry.hanzi} occurrence={occurrence} />
         </li>
        ))}
       </ul>
      </Card>
     </section>
    </Fragment>
   ))}

   <WordStrokePanel hanzi={first.entry.hanzi} />
   <WordCharacters characters={characters} />
  </div>
 );
}

/** Hidden for a guest, who has nowhere to keep an edit. */
function EditButton({ hanzi, onEdit }: { hanzi: string; onEdit: () => void }) {
 const t = useTranslations("Inspector.store");
 const { userId } = useClientSession();
 if (!userId) return null;
 return (
  <Button
   type="button"
   variant="outline"
   size="toolbar"
   aria-label={t("editWord", { hanzi })}
   onClick={onEdit}
  >
   <Pencil />
   <span className="hidden sm:inline">{t("edit")}</span>
  </Button>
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
   {occurrence.source.href ? (
    <SourceLink hanzi={hanzi} occurrence={occurrence} />
   ) : (
    <Typography as="span" variant="bodySmall" tone="success">
     {occurrence.source.label}
    </Typography>
   )}
  </div>
 );
}

/** Leads to the lesson of a meaning. The note of a character opens here, as characters do. */
function SourceLink({
 hanzi,
 occurrence: { isCharacterNote, source },
}: {
 hanzi: string;
 occurrence: VocabularyWordOccurrence;
}) {
 const link = {
  className:
   "flex max-w-full min-w-0 items-center gap-1 justify-self-start text-sm font-medium text-success-text hover:underline",
  children: (
   <>
    <span className="truncate">{source.label}</span>
    <ArrowRight className="size-3.5 shrink-0" />
   </>
  ),
 };
 return isCharacterNote ? (
  <RadicalCharacterLink {...link} hanzi={hanzi} list={[hanzi]} />
 ) : (
  <Link {...link} href={source.href} prefetch={false} />
 );
}

function WordCharacters({ characters }: { characters: readonly VocabularyWordCharacter[] }) {
 const t = useTranslations("Inspector.store");
 if (characters.length === 0) return null;
 const explained = explainedCharactersIn(characters.map(({ hanzi }) => hanzi).join(""));

 return (
  <section className="grid min-w-0 gap-2" aria-label={t("charactersTitle")}>
   <Typography as="h3" variant="sectionTitle">
    {t("charactersTitle")}
   </Typography>
   <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
    {characters.map((character) => (
     <li key={character.hanzi} className="min-w-0">
      <Card variant="default" padding="lg" className="grid h-full content-start gap-2">
       <CharacterNote character={character} explained={explained} />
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
 const edits = useWordEdits();
 return (
  <div className="flex min-w-0 flex-wrap gap-1.5">
   {words.map((word) => (
    <Chip key={word.id} asChild size="md" className="max-w-full">
     <VocabularyWordLink hanzi={word.hanzi}>
      <HanziText as="span" size="small" weight="bold" className="shrink-0">
       {word.hanzi}
      </HanziText>
      <span className="truncate">{editVocabularyEntry(word, edits).occurrences[0]?.meaning}</span>
     </VocabularyWordLink>
    </Chip>
   ))}
  </div>
 );
}

/** The radical note of a character, else what the store knows of it. */
function CharacterNote({
 character,
 explained,
}: {
 character: VocabularyWordCharacter;
 /** The characters of the word that have a radical note. */
 explained: readonly string[];
}) {
 const t = useTranslations("Inspector.store");
 const isExplained = explained.includes(character.hanzi);
 const index = useRadicalCharacterIndex(isExplained);
 const edits = useWordEdits();
 const [note] = index.data?.notesByForm.get(character.hanzi) ?? [];
 const word = character.word && editVocabularyEntry(character.word, edits);
 const { pinyin, hanViet } = note?.character ?? word ?? { pinyin: "", hanViet: "" };
 const meaning = word?.occurrences[0]?.meaning;

 return (
  <>
   <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
    {isExplained ? (
     <RadicalCharacterLink
      hanzi={character.hanzi}
      list={explained}
      aria-label={t("openCharacter", { hanzi: character.hanzi })}
     >
      <HanziText as="span" size="card" tone="primary" weight="black" leading="none">
       {character.hanzi}
      </HanziText>
     </RadicalCharacterLink>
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
     {meaning ? <HanziAwareText text={meaning} variant="bodySmall" tone="default" /> : null}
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
