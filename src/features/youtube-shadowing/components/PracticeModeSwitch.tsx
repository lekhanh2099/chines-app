"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import {
 SegmentedControl,
 type SegmentedControlItem,
} from "@/components/ui/forms/segmented-control";

import {
 DEFAULT_PRACTICE_MODE,
 practiceModeSchema,
 type PracticeMode,
} from "../model/practice-mode";

// The switch also announces the mode that is not built yet; it can never be selected.
const UPCOMING_MODE_KEY = "interpreting";
const modeSwitchKeySchema = z.enum([...practiceModeSchema.options, UPCOMING_MODE_KEY]);
type ModeSwitchKey = z.infer<typeof modeSwitchKeySchema>;

export function PracticeModeSwitch({
 value,
 canUseDictation,
 showUpcoming,
 onBeforeChange,
}: {
 value: PracticeMode;
 canUseDictation: boolean;
 /** The coming-soon mode, left out where the header has no room for it. */
 showUpcoming: boolean;
 onBeforeChange: (nextMode: PracticeMode) => void;
}) {
 const t = useTranslations("YoutubeShadowing");

 const items = useMemo(() => {
  const allItems: SegmentedControlItem<ModeSwitchKey>[] = [
   { key: practiceModeSchema.enum.echo, label: t("dictationMode.tabEcho") },
   { key: practiceModeSchema.enum.shadowing, label: t("dictationMode.tabShadowing") },
   {
    key: practiceModeSchema.enum.dictation,
    label: t("dictationMode.tabDictation"),
    disabled: !canUseDictation,
   },
   { key: UPCOMING_MODE_KEY, label: t("dictationMode.tabInterpretingSoon"), disabled: true },
  ];
  return allItems.filter((item) => showUpcoming || item.key !== UPCOMING_MODE_KEY);
 }, [canUseDictation, showUpcoming, t]);

 const handleChange = (key: ModeSwitchKey) => {
  const parsed = practiceModeSchema.safeParse(key);
  if (!parsed.success) return;
  const nextMode = parsed.data;
  if (nextMode === value) return;
  if (nextMode === practiceModeSchema.enum.dictation && !canUseDictation) return;
  onBeforeChange(nextMode);

  const url = new URL(window.location.href);
  if (nextMode === DEFAULT_PRACTICE_MODE) url.searchParams.delete("mode");
  else url.searchParams.set("mode", nextMode);
  window.history.replaceState(null, "", url);
 };

 return (
  <SegmentedControl
   value={value}
   items={items}
   density="toolbar"
   layout="wrap"
   aria-label={t("dictationMode.switchAria")}
   onChange={handleChange}
  />
 );
}
