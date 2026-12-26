"use client";

import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";

import { listeningTextStore } from "../../runtime/listening-text-store";

/** Turns the pinyin and the meaning of a text on and off. */
export function TextSettings() {
 const t = useTranslations("PassiveListening.text");
 const { showPinyin, showMeaning } = useSelector(listeningTextStore);
 const { toggle } = listeningTextStore.actions;
 return (
  <Typography
   as="div"
   role="group"
   aria-label={t("settings")}
   variant="label"
   weight="semibold"
   className="flex shrink-0 gap-1.5"
  >
   <Chip
    variant={showPinyin ? "accent" : "default"}
    pressed={showPinyin}
    onClick={() => toggle("showPinyin")}
   >
    {t("pinyin")}
   </Chip>
   <Chip
    variant={showMeaning ? "accent" : "default"}
    pressed={showMeaning}
    onClick={() => toggle("showMeaning")}
   >
    {t("meaning")}
   </Chip>
  </Typography>
 );
}
