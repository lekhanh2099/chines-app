"use client";

import { RadicalDetailPanel } from "@/features/hanzihome/components/RadicalDetailPanel";
import type { StaticRadicalData } from "@/features/hanzihome/types";

import { RadicalCharacterNotes } from "./RadicalCharacterNotes";
import { useRadicalCharacterIndex } from "./useRadicalCharacterIndex";

/** One radical and the explained characters that belong to it. */
export function RadicalDetail({
 radical,
 onOpenCharacter,
}: {
 radical: StaticRadicalData;
 onOpenCharacter?: (hanzi: string) => void;
}) {
 const characterIndex = useRadicalCharacterIndex(true);
 const characterSet = characterIndex.data?.sets.find((set) => set.radicalId === radical.id);

 return (
  <div className="grid min-w-0 content-start gap-6">
   <RadicalDetailPanel radical={radical} />
   {characterSet ? (
    <RadicalCharacterNotes set={characterSet} focusCharacter="" onOpenCharacter={onOpenCharacter} />
   ) : null}
  </div>
 );
}
