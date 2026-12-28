"use client";

import { useTranslations } from "next-intl";

import { RadicalDetailPanel } from "@/features/hanzihome/components/RadicalDetailPanel";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import { RadicalCharacterNotes } from "./RadicalCharacterNotes";
import { useRadicalCharacterIndex } from "./useRadicalCharacterIndex";
import { useRadicals } from "./useRadicals";

/** One radical and the explained characters that belong to it. */
export function RadicalDetail({ radicalId }: { radicalId: string }) {
 const characterIndex = useRadicalCharacterIndex(true);
 const characterSet = characterIndex.data?.sets.find((set) => set.radicalId === radicalId);

 return (
  <div className="grid min-w-0 content-start gap-6">
   <RadicalEntry radicalId={radicalId} />
   {characterSet ? <RadicalCharacterNotes set={characterSet} focusCharacter="" /> : null}
  </div>
 );
}

/** What the radical list tells of one radical, or why there is nothing to show. */
export function RadicalEntry({
 radicalId,
}: {
 /** Empty for a radical with explained characters that is not in the list yet. */
 radicalId: string;
}) {
 const t = useTranslations("Radicals.characterNotes");
 const radicals = useRadicals(radicalId !== "");
 const radical = radicals.data?.find((item) => item.id === radicalId);
 if (radical) return <RadicalDetailPanel radical={radical} />;

 return (
  <StudyInstructionText tone="muted">
   {radicalId === ""
    ? t("notInCatalog")
    : radicals.isPending
      ? t("radicalLoading")
      : radicals.isError
        ? t("radicalUnavailable")
        : t("radicalMissing")}
  </StudyInstructionText>
 );
}
