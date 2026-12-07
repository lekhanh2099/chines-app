"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import {
 SegmentedControl,
 type SegmentedControlItem,
} from "@/components/ui/forms/segmented-control";

import {
 DEFAULT_PRACTICE_MODE,
 practiceModeSchema,
 type PracticeMode,
} from "../model/practice-mode";

export function PracticeModeSwitch({
 value,
 canUseEcho,
 canUseDictation,
 showUntimedHint,
 onBeforeChange,
}: {
 value: PracticeMode;
 canUseEcho: boolean;
 canUseDictation: boolean;
 showUntimedHint: boolean;
 onBeforeChange: (nextMode: PracticeMode) => void;
}) {
 const t = useTranslations("YoutubeShadowing");

 const items: SegmentedControlItem<PracticeMode>[] = useMemo(
  () => [
   {
    key: practiceModeSchema.enum.echo,
    label: t("dictationMode.tabEcho"),
    disabled: !canUseEcho,
   },
   {
    key: practiceModeSchema.enum.shadowing,
    label: t("dictationMode.tabShadowing"),
   },
   {
    key: practiceModeSchema.enum.dictation,
    label: t("dictationMode.tabDictation"),
    disabled: !canUseDictation,
   },
  ],
  [canUseDictation, canUseEcho, t],
 );

 const handleChange = (nextMode: PracticeMode) => {
  if (nextMode === value) return;
  if (nextMode === practiceModeSchema.enum.dictation && !canUseDictation) return;
  if (nextMode === practiceModeSchema.enum.echo && !canUseEcho) return;
  onBeforeChange(nextMode);

  const url = new URL(window.location.href);
  if (nextMode === DEFAULT_PRACTICE_MODE) url.searchParams.delete("mode");
  else url.searchParams.set("mode", nextMode);
  window.history.replaceState(null, "", url);
 };

 return (
  <div className="grid min-w-0 gap-1">
   <SegmentedControl
    value={value}
    items={items}
    density="toolbar"
    layout="wrap"
    aria-label={t("dictationMode.switchAria")}
    onChange={handleChange}
   />
   {showUntimedHint ? (
    <Typography as="p" variant="caption" tone="muted">
     {t("dictationMode.untimedDisabledHint")}
    </Typography>
   ) : null}
  </div>
 );
}
