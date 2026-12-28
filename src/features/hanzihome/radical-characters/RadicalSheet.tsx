"use client";

import { useState } from "react";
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
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { radicalForms } from "@/features/hanzihome/components/radical-workspace-utils";
import type { StaticRadicalData } from "@/features/hanzihome/types";
import { VocabularyWordPane } from "@/features/hanzihome/vocabulary-index/VocabularyWordPane";
import { VocabularyWordSheetContext } from "@/features/hanzihome/vocabulary-index/vocabulary-word-sheet-context";

import { RadicalCharacterDetail } from "./RadicalCharacterDetail";
import { RadicalDetail } from "./RadicalDetail";
import { useRadicalCharacterIndex } from "./useRadicalCharacterIndex";

type RadicalSheetProps = {
 /** Every radical that can be opened. */
 radicals: readonly StaticRadicalData[];
 /** The radicals of the list on screen, in its order. */
 list: readonly StaticRadicalData[];
 radicalId: string;
 open: boolean;
 onOpenChange: (open: boolean) => void;
 onSelect: (radicalId: string) => void;
};

/** The radicals of a list in a sheet over it. A character or a word opens on top of its radical. */
export function RadicalSheet({ radicals, ...props }: RadicalSheetProps) {
 const radical = radicals.find((item) => item.id === props.radicalId);
 return radical ? <OpenRadicalSheet radical={radical} {...props} /> : null;
}

function OpenRadicalSheet({
 radical,
 list,
 open,
 onOpenChange,
 onSelect,
}: Omit<RadicalSheetProps, "radicals" | "radicalId"> & { radical: StaticRadicalData }) {
 const t = useTranslations("Radicals.sheet");
 const tNotes = useTranslations("Radicals.characterNotes");
 const tRadicals = useTranslations("Radicals");
 const characterIndex = useRadicalCharacterIndex(open);
 // What lies over the radical; empty strings while nothing does.
 const [hanzi, setHanzi] = useState("");
 const [word, setWord] = useState("");
 const [editWordId, setEditWordId] = useState("");
 // Asks first while the edit form of a word holds text that is not saved.
 const leaveWord = useUnsavedDraftGuard(false);
 const set = characterIndex.data?.sets.find((item) => item.radicalId === radical.id);
 const characters = set?.groups.flatMap((group) => group.characters) ?? [];
 const characterPosition = characters.findIndex((item) => item.hanzi === hanzi);
 const character = characters[characterPosition];
 const position = list.findIndex((item) => item.id === radical.id);
 const name = radical.nameVi || tRadicals("unnamed");
 const [mainForm = radical.radical] = radicalForms(radical.radical);

 const showRadical = (radicalId: string) => {
  setHanzi("");
  setWord("");
  onSelect(radicalId);
 };
 const changeOpen = (nextOpen: boolean) => {
  onOpenChange(nextOpen);
  if (!nextOpen) {
   setHanzi("");
   setWord("");
  }
 };
 const back = word
  ? () => leaveWord(() => setWord(""))
  : character
    ? () => setHanzi("")
    : undefined;

 const radicalNeighbour = (neighbour: StaticRadicalData, isNext: boolean) => {
  const [form = neighbour.radical] = radicalForms(neighbour.radical);
  const neighbourName = neighbour.nameVi || tRadicals("unnamed");
  return (
   <DetailSheetNeighbour
    label={t(isNext ? "openNext" : "openPrevious", { name: neighbourName })}
    isNext={isNext}
    onSelect={() => showRadical(neighbour.id)}
   >
    <HanziText as="span" size="small" weight="bold">
     {form}
    </HanziText>
    <span className="hidden min-w-0 truncate md:inline">
     <Typography as="span" variant="bodySmall" tone="muted">
      {neighbourName}
     </Typography>
    </span>
   </DetailSheetNeighbour>
  );
 };
 const previousRadical = list[position - 1];
 const nextRadical = position < 0 ? undefined : list[position + 1];
 const previousCharacter = characters[characterPosition - 1];
 const nextCharacter = characters[characterPosition + 1];

 return (
  <DetailSheet
   open={open}
   onOpenChange={(nextOpen) => leaveWord(() => changeOpen(nextOpen))}
   onBack={back}
   title={
    word
     ? t("word", { hanzi: word })
     : character
       ? tNotes("openDetail", { hanzi })
       : tRadicals("openRadical", { radical: radical.radical, name })
   }
   position={
    word
     ? t("word", { hanzi: word })
     : character
       ? t("characterPosition", { position: characterPosition + 1, total: characters.length })
       : position < 0
         ? ""
         : t("position", { position: position + 1, total: list.length })
   }
   start={
    back ? (
     <BackButton form={word ? hanzi : mainForm} name={word ? hanzi : name} onBack={back} />
    ) : previousRadical ? (
     radicalNeighbour(previousRadical, false)
    ) : null
   }
   end={
    word ? null : character ? (
     <>
      {previousCharacter ? (
       <DetailSheetNeighbour
        label={t("previousCharacter", { hanzi: previousCharacter.hanzi })}
        isNext={false}
        onSelect={() => setHanzi(previousCharacter.hanzi)}
       />
      ) : null}
      {nextCharacter ? (
       <DetailSheetNeighbour
        label={t("nextCharacter", { hanzi: nextCharacter.hanzi })}
        isNext
        onSelect={() => setHanzi(nextCharacter.hanzi)}
       />
      ) : null}
     </>
    ) : nextRadical ? (
     radicalNeighbour(nextRadical, true)
    ) : null
   }
  >
   <VocabularyWordSheetContext
    value={{
     isAvailable: true,
     openWord: (nextWord, nextEditWordId = "") => {
      setWord(nextWord.trim());
      setEditWordId(nextEditWordId);
     },
     closeWord: () => setWord(""),
     activeHanzi: word,
    }}
   >
    <DetailSheetPane key={radical.id} isCovered={Boolean(character)}>
     <RadicalDetail radical={radical} onOpenCharacter={setHanzi} />
    </DetailSheetPane>
    {set && character ? (
     <DetailSheetPane key={`character:${hanzi}`} isCovered={Boolean(word)}>
      <RadicalCharacterDetail set={set} character={character} headingLevel="h2" />
     </DetailSheetPane>
    ) : null}
    {word ? (
     <VocabularyWordPane key={`word:${word}:${editWordId}`} hanzi={word} editWordId={editWordId} />
    ) : null}
   </VocabularyWordSheetContext>
  </DetailSheet>
 );
}

/** Back to what lies below, where the learner left it. */
function BackButton({ form, name, onBack }: { form: string; name: string; onBack: () => void }) {
 const t = useTranslations("Radicals.sheet");
 return (
  <Button
   type="button"
   variant="ghost"
   size="touch"
   className="min-w-0"
   aria-label={t("backTo", { name })}
   onClick={onBack}
  >
   <ArrowLeft data-icon="inline-start" />
   <HanziText as="span" size="small" weight="bold">
    {form}
   </HanziText>
   {name === form ? null : (
    <span className="hidden min-w-0 truncate md:inline">
     <Typography as="span" variant="bodySmall" tone="muted">
      {name}
     </Typography>
    </span>
   )}
  </Button>
 );
}
