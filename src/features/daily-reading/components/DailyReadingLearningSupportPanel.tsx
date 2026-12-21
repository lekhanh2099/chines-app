"use client";

import { Check, ChevronDown, ChevronUp, Copy, FileJson, Save, Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/display/badge";
import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { Label } from "@/components/ui/forms/label";
import { Separator } from "@/components/ui/layout/separator";
import { Textarea } from "@/components/ui/forms/textarea";
import { Typography } from "@/components/ui/display/typography";
import { Link } from "@/i18n/navigation";

import { updateDailyReadingManualEnrichment } from "@/features/daily-reading/local/daily-reading-storage.client";
import {
 buildDailyReadingAgentPrompt,
 exportDailyReadingManualEnrichmentJson,
 parseDailyReadingManualEnrichmentImport,
} from "@/features/daily-reading/model/daily-reading-agent-prompt";
import type { DailyReading } from "@/features/daily-reading/model/daily-reading.schemas";
import { useDailyReadingSettings } from "@/features/daily-reading/services/daily-reading.client";

export function DailyReadingLearningSupportPanel({ reading }: { reading: DailyReading }) {
 const t = useTranslations("DailyReading");
 const { settings } = useDailyReadingSettings();
 const [copied, setCopied] = useState(false);
 const [previewOpen, setPreviewOpen] = useState(false);
 const [jsonDraft, setJsonDraft] = useState("");
 const [errorMessage, setErrorMessage] = useState("");
 const [warnings, setWarnings] = useState<readonly string[]>([]);

 const renderedPrompt = useMemo(
  () => buildDailyReadingAgentPrompt(reading, settings),
  [reading, settings],
 );
 const translationReady = reading.enrichment.translation.status === "ready";
 const vocabularyCount =
  reading.enrichment.vocabulary.status === "ready"
   ? reading.enrichment.vocabulary.data.items.length
   : 0;
 const vocabularyReady = vocabularyCount > 0;
 const hasExistingData = translationReady || vocabularyReady;

 async function handleCopyPrompt() {
  try {
   await navigator.clipboard.writeText(renderedPrompt);
   setCopied(true);
   toast.success(t("manualEnrichment.toast.promptCopied"));
   window.setTimeout(() => setCopied(false), 2_000);
  } catch {
   setPreviewOpen(true);
   toast.error(t("manualEnrichment.toast.copyFailed"));
  }
 }

 function handleLoadExistingJson() {
  setJsonDraft(exportDailyReadingManualEnrichmentJson(reading));
  setErrorMessage("");
  setWarnings([]);
 }

 function handleSaveJson() {
  const parsed = parseDailyReadingManualEnrichmentImport(jsonDraft, reading);
  if (!parsed.ok) {
   setErrorMessage(parsed.error);
   setWarnings([]);
   return;
  }

  try {
   updateDailyReadingManualEnrichment(reading.id, {
    translation: parsed.translation,
    vocabulary: parsed.vocabulary,
   });
   setErrorMessage("");
   setWarnings(parsed.warnings);
   setJsonDraft("");
   if (parsed.translation !== null && parsed.vocabulary !== null) {
    toast.success(t("manualEnrichment.toast.savedBoth", { count: parsed.vocabulary.items.length }));
   } else if (parsed.translation !== null) {
    toast.success(t("manualEnrichment.toast.savedTranslation"));
   } else if (parsed.vocabulary !== null) {
    toast.success(
     t("manualEnrichment.toast.savedVocabulary", { count: parsed.vocabulary.items.length }),
    );
   }
  } catch (error) {
   setErrorMessage(error instanceof Error ? error.message : t("manualEnrichment.toast.saveFailed"));
  }
 }

 return (
  <Card variant="subtle" padding="md" className="grid min-w-0 gap-4">
   <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
    <div className="grid min-w-0 gap-1.5">
     <div className="flex flex-wrap items-center gap-2">
      <Typography as="h2" variant="cardTitle" weight="bold">
       {t("manualEnrichment.title")}
      </Typography>
      <Badge variant={translationReady ? "success" : "default"} size="sm" casing="natural">
       {translationReady
        ? t("manualEnrichment.status.translationReady")
        : t("manualEnrichment.status.translationEmpty")}
      </Badge>
      <Badge variant={vocabularyReady ? "success" : "default"} size="sm" casing="natural">
       {vocabularyReady
        ? t("manualEnrichment.status.vocabularyReady", { count: vocabularyCount })
        : t("manualEnrichment.status.vocabularyEmpty")}
      </Badge>
     </div>
     <Typography as="p" variant="bodySmall" tone="muted">
      {t("manualEnrichment.description")}
     </Typography>
    </div>

    <Button type="button" variant="outline" size="compact" asChild className="shrink-0 self-start">
     <Link href="/settings?section=ai&panel=daily-reading" prefetch={false}>
      <Settings data-icon="inline-start" />
      {t("manualEnrichment.actions.editPromptTemplate")}
     </Link>
    </Button>
   </div>

   <Separator />

   <section className="grid gap-3" aria-labelledby="daily-reading-copy-prompt-heading">
    <div className="grid gap-1">
     <Typography as="h3" id="daily-reading-copy-prompt-heading" weight="bold">
      {t("manualEnrichment.step1.title")}
     </Typography>
     <Typography as="p" variant="bodySmall" tone="muted">
      {t("manualEnrichment.step1.description", {
       paragraphs: reading.article.paragraphs.length,
       vocabularyCount: settings.vocabularyCount,
      })}
     </Typography>
    </div>

    <div className="flex flex-wrap items-center gap-2">
     <Button type="button" size="toolbar" onClick={() => void handleCopyPrompt()}>
      {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
      {copied ? t("manualEnrichment.actions.copied") : t("manualEnrichment.actions.copyPrompt")}
     </Button>
     <Button
      type="button"
      variant="outline"
      size="toolbar"
      aria-expanded={previewOpen}
      aria-controls="daily-reading-prompt-preview"
      onClick={() => setPreviewOpen((value) => !value)}
     >
      {previewOpen ? (
       <ChevronUp data-icon="inline-start" />
      ) : (
       <ChevronDown data-icon="inline-start" />
      )}
      {previewOpen
       ? t("manualEnrichment.actions.hidePreview")
       : t("manualEnrichment.actions.showPreview")}
     </Button>
    </div>

    {previewOpen ? (
     <Textarea
      id="daily-reading-prompt-preview"
      font="mono"
      density="compact"
      rows={12}
      readOnly
      value={renderedPrompt}
      aria-label={t("manualEnrichment.step1.previewAria")}
     />
    ) : null}
   </section>

   <Separator />

   <section className="grid gap-3" aria-labelledby="daily-reading-paste-json-heading">
    <div className="flex flex-wrap items-start justify-between gap-2">
     <div className="grid gap-1">
      <Typography as="h3" id="daily-reading-paste-json-heading" weight="bold">
       {t("manualEnrichment.step2.title")}
      </Typography>
      <Typography as="p" variant="bodySmall" tone="muted">
       {t("manualEnrichment.step2.description")}
      </Typography>
     </div>
     {hasExistingData ? (
      <Button type="button" variant="outline" size="compact" onClick={handleLoadExistingJson}>
       <FileJson data-icon="inline-start" />
       {t("manualEnrichment.actions.loadCurrentJson")}
      </Button>
     ) : null}
    </div>

    <div className="grid gap-2">
     <Label htmlFor="daily-reading-manual-json-input" variant="label" weight="semibold">
      {t("manualEnrichment.step2.inputLabel")}
     </Label>
     <Textarea
      id="daily-reading-manual-json-input"
      font="mono"
      density="comfortable"
      rows={12}
      value={jsonDraft}
      onChange={(event) => {
       setJsonDraft(event.currentTarget.value);
       if (errorMessage) setErrorMessage("");
      }}
      placeholder={t("manualEnrichment.step2.inputPlaceholder")}
      aria-invalid={errorMessage.length > 0}
     />
    </div>

    {errorMessage ? (
     <Typography as="p" variant="bodySmall" tone="danger" role="alert">
      {errorMessage}
     </Typography>
    ) : null}

    {warnings.length > 0 ? (
     <div className="grid gap-1">
      {warnings.map((warning) => (
       <Typography key={warning} as="p" variant="caption" tone="warning">
        {warning}
       </Typography>
      ))}
     </div>
    ) : null}

    <div className="flex flex-wrap items-center gap-2">
     <Button
      type="button"
      size="toolbar"
      onClick={handleSaveJson}
      disabled={jsonDraft.trim().length === 0}
     >
      <Save data-icon="inline-start" />
      {t("manualEnrichment.actions.validateAndSave")}
     </Button>
     {jsonDraft.trim().length > 0 ? (
      <Button
       type="button"
       variant="ghost"
       size="toolbar"
       onClick={() => {
        setJsonDraft("");
        setErrorMessage("");
        setWarnings([]);
       }}
      >
       {t("manualEnrichment.actions.clearInput")}
      </Button>
     ) : null}
    </div>
   </section>
  </Card>
 );
}
