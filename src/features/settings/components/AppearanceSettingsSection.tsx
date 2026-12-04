"use client";

import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
 ThemeModeSchema,
 ThemePaletteSchema,
 type ThemeMode,
} from "@/components/layout/theme/theme-contract";
import { useTheme } from "@/components/layout/theme/ThemeProvider";
import { Button } from "@/components/ui/actions/button";
import { Label } from "@/components/ui/forms/label";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Switch } from "@/components/ui/forms/switch";
import { Typography } from "@/components/ui/display/typography";

export function AppearanceSettingsSection() {
 const t = useTranslations("Settings.appearance");
 const { mode, palette, uiStyle, setMode, setPalette, setUiStyle } = useTheme();
 const themeModeItems: Array<{
  key: ThemeMode;
  label: string;
  compactLabel: string;
  icon: LucideIcon;
 }> = [
  {
   key: ThemeModeSchema.enum.system,
   label: t("modes.system"),
   compactLabel: t("modes.systemCompact"),
   icon: Monitor,
  },
  {
   key: ThemeModeSchema.enum.light,
   label: t("modes.light"),
   compactLabel: t("modes.light"),
   icon: Sun,
  },
  {
   key: ThemeModeSchema.enum.dark,
   label: t("modes.dark"),
   compactLabel: t("modes.dark"),
   icon: Moon,
  },
 ];
 const paletteOptions = ThemePaletteSchema.options.map((value) => ({
  value,
  label: t(`palettes.${value}.label`),
  description: t(`palettes.${value}.description`),
 }));
 const selectedPalette = paletteOptions.find((option) => option.value === palette);

 return (
  <section className="grid gap-3">
   <header className="grid gap-1">
    <Typography as="h2" variant="sectionTitle" weight="bold">
     {t("title")}
    </Typography>
    <Typography as="p" variant="bodySmall" tone="muted">
     {t("description")}
    </Typography>
   </header>

   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="grid gap-1">
     <Typography as="h3" variant="label" weight="bold">
      {t("modeTitle")}
     </Typography>
     <Typography as="p" variant="caption" tone="muted">
      {t("modeDescription")}
     </Typography>
    </div>
    <SegmentedControl<ThemeMode>
     value={mode}
     items={themeModeItems}
     onChange={setMode}
     density="touch"
     layout="wrap"
     className="w-auto"
     aria-label={t("modeAria")}
    />
   </div>

   <div className="grid gap-2">
    <Typography as="h3" variant="label" weight="bold">
     {t("paletteTitle")}
    </Typography>

    <div
     role="group"
     aria-label={t("paletteAria")}
     className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
    >
     {paletteOptions.map((option) => {
      const selected = palette === option.value;

      return (
       <Button
        key={option.value}
        type="button"
        variant={selected ? "segmentedActive" : "ghost"}
        size="touch"
        align="between"
        wrap="normal"
        aria-pressed={selected}
        onClick={() => setPalette(option.value)}
        className="w-full"
       >
        <span className="flex min-w-0 items-center gap-2">
         <span
          className="theme-palette-swatch"
          data-theme-swatch={option.value}
          aria-hidden="true"
         />
         <span className="min-w-0 text-left">{option.label}</span>
        </span>
        {selected ? <Check data-icon="inline-end" /> : null}
       </Button>
      );
     })}
    </div>
    {selectedPalette ? (
     <Typography as="p" variant="bodySmall" tone="muted">
      {selectedPalette.description}
     </Typography>
    ) : null}
   </div>

   <div className="flex min-h-11 min-w-0 items-center justify-between gap-4 py-2.5">
    <div className="grid min-w-0 gap-1">
     <Label htmlFor="tactile-ui" variant="label" tone="default" weight="bold">
      {t("tactileUi")}
     </Label>
     <Typography as="p" id="tactile-ui-description" variant="bodySmall" tone="muted">
      {t("tactileUiDescription")}
     </Typography>
    </div>
    <Switch
     id="tactile-ui"
     checked={uiStyle === "tactile"}
     onCheckedChange={(enabled) => setUiStyle(enabled ? "tactile" : "classic")}
     aria-describedby="tactile-ui-description"
     tone="accent"
    />
   </div>
  </section>
 );
}
