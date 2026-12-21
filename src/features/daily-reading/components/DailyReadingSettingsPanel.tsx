"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useDailyReadingSettings } from "@/features/daily-reading/services/daily-reading.client";
import type { DailyReadingSettings } from "@/features/daily-reading/model/daily-reading.schemas";

import { DailyReadingPromptSettingsSection } from "./DailyReadingPromptSettingsSection";

export function DailyReadingSettingsPanel() {
 const t = useTranslations("DailyReading");
 const { settings, update } = useDailyReadingSettings();

 function saveSettings(patch: Partial<DailyReadingSettings>) {
  try {
   update(patch);
  } catch {
   toast.error(t("settings.toast.settingFailed"));
  }
 }

 return <DailyReadingPromptSettingsSection settings={settings} saveSettings={saveSettings} />;
}
