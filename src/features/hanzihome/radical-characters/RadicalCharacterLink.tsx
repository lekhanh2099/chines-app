"use client";

import type { ComponentProps } from "react";

import { DetailSheetLink } from "@/components/layout/workspace/detail-sheet";
import { useStudySheet } from "@/features/hanzihome/study-sheet/study-sheet-context";

import { radicalCharacterHref } from "./radical-character-forms";

/** Opens one explained character: in the sheet of the page around it, else at its address. */
export function RadicalCharacterLink({
 hanzi,
 list,
 onOpened,
 ...props
}: Omit<ComponentProps<typeof DetailSheetLink>, "href" | "onOpen"> & {
 hanzi: string;
 /** The characters it stands among, for the way to the one before and after it. */
 list: readonly string[];
 onOpened?: () => void;
}) {
 const sheet = useStudySheet();

 return (
  <DetailSheetLink
   {...props}
   href={radicalCharacterHref(hanzi)}
   onOpen={
    sheet.isAvailable
     ? () => {
        sheet.openCharacter(hanzi, list);
        onOpened?.();
       }
     : undefined
   }
  />
 );
}
