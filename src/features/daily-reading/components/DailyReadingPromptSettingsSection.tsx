"use client";

import { RotateCcw, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { SettingsRow, SettingsRowGroup } from "@/components/patterns/settings-row";
import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { Input } from "@/components/ui/forms/input";
import { Label } from "@/components/ui/forms/label";
import {
 Select,
 SelectContent,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Textarea } from "@/components/ui/forms/textarea";
import { Typography } from "@/components/ui/display/typography";
import {
 DAILY_READING_PROMPT_PLACEHOLDERS,
 defaultDailyReadingAgentPromptTemplate,
} from "@/features/daily-reading/model/daily-reading-agent-prompt";
import {
 dailyReadingSettingsSchema,
 type DailyReadingSettings,
} from "@/features/daily-reading/model/daily-reading.schemas";

type DailyReadingPromptSettingsSectionProps = {
 settings: DailyReadingSettings;
 saveSettings(patch: Partial<DailyReadingSettings>): void;
};

export function DailyReadingPromptSettingsSection({
 settings,
 saveSettings,
}: DailyReadingPromptSettingsSectionProps) {
 const t = useTranslations("DailyReading");
 const [editedPrompt, setEditedPrompt] = useState<string | null>(null);
 const draftPrompt = editedPrompt ?? settings.agentPromptTemplate;
 const isDirty = editedPrompt !== null && editedPrompt !== settings.agentPromptTemplate;

 function handleSavePrompt() {
  const trimmed = draftPrompt.trim();
  if (trimmed.length === 0) {
   toast.error(t("settings.prompt.emptyError"));
   return;
  }
  saveSettings({ agentPromptTemplate: trimmed });
  setEditedPrompt(null);
  toast.success(t("settings.prompt.saved"));
 }

 function handleResetPrompt() {
  saveSettings({ agentPromptTemplate: defaultDailyReadingAgentPromptTemplate });
  setEditedPrompt(null);
  toast.success(t("settings.prompt.resetDone"));
 }

 function handleInsertToken(token: string) {
  setEditedPrompt(
   `${draftPrompt}${draftPrompt.endsWith(" ") || draftPrompt.endsWith("\n") ? "" : " "}${token}`,
  );
 }

 return (
  <section className="grid min-w-0 gap-5" aria-labelledby="daily-reading-prompt-settings">
   <header className="grid gap-1">
    <Typography as="h2" id="daily-reading-prompt-settings" variant="sectionTitle" weight="bold">
     {t("settings.prompt.title")}
    </Typography>
    <Typography as="p" variant="bodySmall" tone="muted" className="max-w-3xl">
     {t("settings.prompt.description")}
    </Typography>
   </header>

   <SettingsRowGroup>
    <SettingsRow
     label={t("settings.capture.levelLabel")}
     description={t("settings.capture.levelDescription")}
     controlId="daily-reading-level"
    >
     <Select
      value={settings.targetLevel}
      onValueChange={(value) =>
       saveSettings({ targetLevel: dailyReadingSettingsSchema.shape.targetLevel.parse(value) })
      }
     >
      <SelectTrigger
       id="daily-reading-level"
       className="w-52 max-w-full"
       aria-describedby="daily-reading-level-description"
      >
       <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
       <SelectItem value="HSK4">HSK 4</SelectItem>
       <SelectItem value="HSK5">HSK 5</SelectItem>
       <SelectItem value="HSK6">HSK 6</SelectItem>
      </SelectContent>
     </Select>
    </SettingsRow>
    <SettingsRow
     label={t("settings.ai.vocabularyCount")}
     description={t("settings.prompt.vocabularyCountHint")}
     controlId="daily-reading-vocabularyCount"
    >
     <div className="w-52 max-w-full">
      <Input
       id="daily-reading-vocabularyCount"
       type="number"
       min={1}
       max={24}
       value={settings.vocabularyCount}
       aria-describedby="daily-reading-vocabularyCount-description"
       onChange={(event) => {
        const value = event.currentTarget.valueAsNumber;
        if (!Number.isInteger(value) || value < 1 || value > 24) return;
        saveSettings({ vocabularyCount: value });
       }}
      />
     </div>
    </SettingsRow>
   </SettingsRowGroup>

   <div className="grid gap-2">
    <Label htmlFor="daily-reading-agent-prompt" variant="label" weight="semibold">
     {t("settings.prompt.templateLabel")}
    </Label>
    <Textarea
     id="daily-reading-agent-prompt"
     font="mono"
     density="comfortable"
     rows={12}
     value={draftPrompt}
     onChange={(event) => setEditedPrompt(event.currentTarget.value)}
     placeholder={t("settings.prompt.templatePlaceholder")}
    />
    <div className="flex flex-wrap items-center gap-1.5">
     <Typography variant="caption" tone="muted">
      {t("settings.prompt.placeholdersLabel")}
     </Typography>
     {DAILY_READING_PROMPT_PLACEHOLDERS.map((token) => (
      <Chip key={token} size="sm" onClick={() => handleInsertToken(token)}>
       {token}
      </Chip>
     ))}
    </div>
   </div>

   <div className="flex flex-wrap items-center gap-2">
    <Button type="button" size="toolbar" onClick={handleSavePrompt} disabled={!isDirty}>
     <Save data-icon="inline-start" />
     {t("settings.prompt.save")}
    </Button>
    <Button type="button" variant="outline" size="toolbar" onClick={handleResetPrompt}>
     <RotateCcw data-icon="inline-start" />
     {t("settings.prompt.reset")}
    </Button>
   </div>
  </section>
 );
}
