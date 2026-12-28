"use client";

import { useState, type ComponentProps } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { useClientSession } from "@/components/providers/QueryProvider";
import { Button } from "@/components/ui/actions/button";
import { StudySheetProvider } from "@/features/hanzihome/study-sheet/StudySheet";

import { AddWordDialog } from "./AddWordDialog";

/** Opens the form that adds words to the store. A guest has nowhere to keep them, so gets none. */
export function AddWordButton({
 hanzi = "",
 ...button
}: Pick<ComponentProps<typeof Button>, "variant" | "size" | "className"> & {
 /** The word to start with, such as one the learner looked for in vain. */
 hanzi?: string;
}) {
 const t = useTranslations("Inspector.store");
 const { userId, isResolved } = useClientSession();
 const [isOpen, setIsOpen] = useState(false);
 if (isResolved && !userId) return null;

 return (
  <StudySheetProvider>
   <Button type="button" {...button} disabled={!userId} onClick={() => setIsOpen(true)}>
    <Plus data-icon="inline-start" />
    {t("addWord")}
   </Button>
   <AddWordDialog isOpen={isOpen} hanzi={hanzi} onClose={() => setIsOpen(false)} />
  </StudySheetProvider>
 );
}
