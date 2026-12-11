"use client";

import { Eye, Type, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import {
 Select,
 SelectContent,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Switch } from "@/components/ui/forms/switch";
import { Typography } from "@/components/ui/display/typography";
import { HanziFontPreview } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 fontOptions,
 revealOptions,
 sizeOptions,
 visibilityOptions,
} from "@/features/hanzihome/components/lesson-overview/LessonReadingSettings";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { SeparableVerbLegendHint } from "./SeparableVerbLegendHint";

const rowClassName = "flex min-h-12 min-w-0 items-center justify-between gap-3 py-1.5";

/** Reading settings for the touch dialog: switches first, then compact font, size and reveal pickers. */
export function ReadingSettingsTouchControls({
 displayMode,
 onChange,
}: {
 displayMode: LessonDisplayMode;
 onChange: (updates: Partial<LessonDisplayMode>) => void;
}) {
 const t = useTranslations("Reader.study.chrome.tools");

 return (
  <div className="grid gap-5">
   <section className="grid gap-1">
    <SettingsGroupLabel icon={Eye} label={t("display")} />
    <div className="divide-y divide-border-default">
     {visibilityOptions.map((option) => (
      <label key={option.key} className={rowClassName}>
       <span className="flex min-w-0 items-center gap-1">
        <Typography as="span" variant="body" tone="default">
         {option.label}
        </Typography>
        {option.key === "showSeparableVerbs" ? <SeparableVerbLegendHint /> : null}
       </span>
       <Switch
        checked={displayMode[option.key]}
        disabled={
         displayMode.revealMode === "tap" &&
         (option.key === "showPinyin" || option.key === "showMeaning")
        }
        onCheckedChange={(checked) => onChange({ [option.key]: checked })}
        aria-label={option.label}
       />
      </label>
     ))}
     <label className={rowClassName}>
      <Typography as="span" variant="body" tone="default">
       {t("autoPinyin")}
      </Typography>
      <Switch
       checked={displayMode.autoDetectPinyin}
       onCheckedChange={(checked) => onChange({ autoDetectPinyin: checked })}
       aria-label={t("autoPinyin")}
      />
     </label>
    </div>
   </section>

   <section className="grid gap-1">
    <SettingsGroupLabel icon={Type} label={t("text")} />
    <div className="divide-y divide-border-default">
     <div className={rowClassName}>
      <Typography as="span" variant="body" tone="default">
       {t("font")}
      </Typography>
      <Select
       value={displayMode.hanziFont}
       onValueChange={(value) => {
        const option = fontOptions.find((item) => item.value === value);
        if (option) onChange({ hanziFont: option.value });
       }}
      >
       <SelectTrigger aria-label={t("font")} className="w-48 min-w-0">
        <SelectValue />
       </SelectTrigger>
       <SelectContent>
        {fontOptions.map((option) => (
         <SelectItem key={option.value} value={option.value}>
          <HanziFontPreview as="span" font={option.value} leading="none">
           文
          </HanziFontPreview>
          {option.label}
         </SelectItem>
        ))}
       </SelectContent>
      </Select>
     </div>
     <div className={rowClassName}>
      <Typography as="span" variant="body" tone="default">
       {t("size")}
      </Typography>
      <Select
       value={displayMode.hanziSize}
       onValueChange={(value) => {
        const option = sizeOptions.find((item) => item.value === value);
        if (option) onChange({ hanziSize: option.value });
       }}
      >
       <SelectTrigger aria-label={t("size")} className="w-48 min-w-0">
        <SelectValue />
       </SelectTrigger>
       <SelectContent>
        {sizeOptions.map((option) => (
         <SelectItem key={option.value} value={option.value}>
          {option.label}
         </SelectItem>
        ))}
       </SelectContent>
      </Select>
     </div>
     <div className="grid gap-2 py-2.5">
      <Typography as="span" variant="body" tone="default">
       {t("revealMode")}
      </Typography>
      <SegmentedControl<LessonDisplayMode["revealMode"]>
       value={displayMode.revealMode}
       items={revealOptions.map((option) => ({ key: option.value, label: option.label }))}
       onChange={(revealMode) => onChange({ revealMode })}
       density="touch"
       layout="wrap"
       aria-label={t("revealMode")}
      />
     </div>
    </div>
   </section>
  </div>
 );
}

function SettingsGroupLabel({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
 return (
  <div className="flex items-center gap-2">
   <Icon aria-hidden="true" className="size-4 text-text-muted" />
   <Typography as="h3" variant="cardTitle" tone="muted" weight="black" transform="uppercase">
    {label}
   </Typography>
  </div>
 );
}
