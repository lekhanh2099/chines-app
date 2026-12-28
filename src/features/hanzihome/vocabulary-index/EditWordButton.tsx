"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

import { useClientSession } from "@/components/providers/QueryProvider";
import { Button } from "@/components/ui/actions/button";
import { useStudySheet } from "@/features/hanzihome/study-sheet/study-sheet-context";

/**
 * Opens the edit form of a store word over the list that shows it. Renders nothing for a guest,
 * who has nowhere to keep an edit, and outside a list that shows its words in a sheet.
 */
export function EditWordButton({ hanzi, wordId }: { hanzi: string; wordId: string }) {
 const t = useTranslations("Inspector.store");
 const { userId } = useClientSession();
 const sheet = useStudySheet();
 if (!userId || !sheet.isAvailable) return null;

 return (
  <Button
   type="button"
   variant="ghost"
   size="compact"
   title={t("edit")}
   aria-label={t("editWord", { hanzi })}
   onClick={() => sheet.openWord(hanzi, wordId)}
  >
   <Pencil className="size-4" />
  </Button>
 );
}
