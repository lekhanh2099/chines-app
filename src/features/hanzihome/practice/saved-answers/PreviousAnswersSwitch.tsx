"use client";

import { useId } from "react";
import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";

import { Label } from "@/components/ui/forms/label";
import { Switch } from "@/components/ui/forms/switch";
import { previousAnswersStore } from "./previous-answers-store";

/** Practice opens with the learner's earlier answers, or blank to start over. */
export function PreviousAnswersSwitch() {
 const t = useTranslations("SavedAnswers");
 const id = useId();
 const isShown = useSelector(previousAnswersStore, (state) => state.isShown);

 return (
  <div className="flex min-h-11 items-center gap-2">
   <Switch
    id={id}
    size="sm"
    checked={isShown}
    onCheckedChange={previousAnswersStore.actions.setShown}
   />
   <Label htmlFor={id} tone="secondary" className="min-h-11 cursor-pointer">
    {t("showPrevious")}
   </Label>
  </div>
 );
}
