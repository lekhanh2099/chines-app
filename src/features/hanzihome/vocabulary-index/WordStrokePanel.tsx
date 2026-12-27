"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import { CharacterWriterCard } from "./CharacterWriterCard";
import { getUniqueChineseCharacters } from "./hanzi-characters";

/** Stroke order and writing practice for each character of a store word. */
export function WordStrokePanel({ hanzi }: { hanzi: string }) {
 const t = useTranslations("Inspector.store");
 const characters = getUniqueChineseCharacters(hanzi);
 const [selected, setSelected] = useState("");
 const [firstCharacter] = characters;
 if (firstCharacter === undefined) return null;
 const activeCharacter = characters.includes(selected) ? selected : firstCharacter;

 return (
  <Card asChild variant="section" padding="lg">
   <section aria-label={t("strokesTitle")}>
    <CharacterWriterCard
     character={activeCharacter}
     title={t("strokesTitle")}
     picker={
      characters.length > 1 ? (
       <div className="flex flex-wrap gap-2">
        {characters.map((character) => (
         <Button
          key={character}
          type="button"
          size="icon"
          variant={activeCharacter === character ? "active" : "outline"}
          aria-pressed={activeCharacter === character}
          onClick={() => setSelected(character)}
         >
          <HanziText as="span" size="medium" leading="none">
           {character}
          </HanziText>
         </Button>
        ))}
       </div>
      ) : undefined
     }
    />
   </section>
  </Card>
 );
}
