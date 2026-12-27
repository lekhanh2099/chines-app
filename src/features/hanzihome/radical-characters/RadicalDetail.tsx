"use client";

import { useState } from "react";

import { RadicalDetailPanel } from "@/features/hanzihome/components/RadicalDetailPanel";
import { RadicalEditDialog } from "@/features/hanzihome/components/RadicalEditDialog";
import { useHanziHomeCanEdit } from "@/features/hanzihome/hooks/useHanziHomeCanEdit";
import type { StaticRadicalData } from "@/features/hanzihome/types";

import { RadicalCharacterNotes } from "./RadicalCharacterNotes";
import { useRadicalCharacterIndex } from "./useRadicalCharacterIndex";

/** One catalog radical, with its editor, and the explained characters that belong to it. */
export function RadicalDetail({
 radical,
 onOpenCharacter,
}: {
 radical: StaticRadicalData;
 onOpenCharacter?: (hanzi: string) => void;
}) {
 const canEdit = useHanziHomeCanEdit();
 const characterIndex = useRadicalCharacterIndex(true);
 const [editing, setEditing] = useState(false);
 const characterSet = characterIndex.data?.sets.find((set) => set.radicalId === radical.id);

 return (
  <div className="grid min-w-0 content-start gap-6">
   <RadicalDetailPanel radical={radical} editMode={canEdit} onEdit={() => setEditing(true)} />
   {characterSet ? (
    <RadicalCharacterNotes set={characterSet} focusCharacter="" onOpenCharacter={onOpenCharacter} />
   ) : null}
   <RadicalEditDialog radical={editing ? radical : null} open={editing} onOpenChange={setEditing} />
  </div>
 );
}
