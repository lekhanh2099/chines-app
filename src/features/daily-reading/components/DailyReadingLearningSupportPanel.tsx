"use client";

import {
 Check,
 ChevronDown,
 ChevronUp,
 ClipboardPaste,
 Copy,
 FileJson,
 Layers,
 Save,
 Settings,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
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
 buildDailyReadingShortcutPrompt,
 type DailyReadingManualEnrichmentParseResult,
 exportDailyReadingManualEnrichmentJson,
 parseDailyReadingManualEnrichmentImport,
} from "@/features/daily-reading/model/daily-reading-agent-prompt";
import type { DailyReading } from "@/features/daily-reading/model/daily-reading.schemas";
import {
 useDailyReadingSettings,
 watchDailyReadingShortcut,
} from "@/features/daily-reading/services/daily-reading.client";

export function DailyReadingLearningSupportPanel({ reading }: { reading: DailyReading }) {
 const t = useTranslations("DailyReading");
 const { settings } = useDailyReadingSettings();
 const manual = useRef<HTMLDetailsElement>(null);
 const [shortcutResult, setShortcutResult] = useState("");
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

 const preview = useMemo(
  () => (shortcutResult ? parseDailyReadingManualEnrichmentImport(shortcutResult, reading) : null),
  [shortcutResult, reading],
 );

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
  const parsed = preview ?? parseDailyReadingManualEnrichmentImport(jsonDraft, reading);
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
   setShortcutResult("");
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

   {preview === null ? (
    <DailyReadingShortcutActions
     reading={reading}
     renderedPrompt={renderedPrompt}
     disabled={jsonDraft.length > 0}
     onReceive={(text) => {
      setShortcutResult(text);
      setErrorMessage("");
      setWarnings([]);
     }}
     onManual={(showPrompt) => {
      if (manual.current) manual.current.open = true;
      setPreviewOpen(showPrompt);
     }}
    />
   ) : null}
   <Separator />
   {preview ? (
    <DailyReadingShortcutPreview
     preview={preview}
     hasExistingData={hasExistingData}
     onSave={handleSaveJson}
     onCancel={() => {
      setShortcutResult("");
      setErrorMessage("");
     }}
    />
   ) : (
    <details ref={manual} className="min-w-0">
     <summary className="cursor-pointer py-1">
      <Typography as="span" weight="bold">
       {t("shortcut.manual")}
      </Typography>
     </summary>
     <div className="grid min-w-0 gap-4 pt-3">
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
        <Button type="button" variant="ghost" size="toolbar" asChild>
         <Link href="/settings?section=ai&panel=daily-reading" prefetch={false}>
          <Settings data-icon="inline-start" />
          {t("manualEnrichment.actions.editPromptTemplate")}
         </Link>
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
     </div>
    </details>
   )}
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
  </Card>
 );
}

function DailyReadingShortcutActions({
 reading,
 renderedPrompt,
 disabled,
 onReceive,
 onManual,
}: {
 reading: DailyReading;
 renderedPrompt: string;
 disabled: boolean;
 onReceive(text: string): void;
 onManual(showPrompt: boolean): void;
}) {
 const t = useTranslations("DailyReading");
 const [shortcutMessage, setShortcutMessage] = useState("");
 const [busy, setBusy] = useState(false);
 const pending = useRef<AbortController>(null);

 useEffect(() => {
  return () => pending.current?.abort();
 }, [disabled, reading.id, reading.article.fingerprint]);

 async function launchShortcut() {
  pending.current?.abort();
  const controller = new AbortController();
  pending.current = controller;
  const { signal } = controller;
  setBusy(true);
  setShortcutMessage("");
  try {
   const prompt = buildDailyReadingShortcutPrompt(reading, renderedPrompt);
   await navigator.clipboard.writeText(prompt);
   if (signal.aborted) return;

   watchDailyReadingShortcut({
    controller,
    reading,
    prompt,
    onReceive,
    onRetry: () => setShortcutMessage(t("shortcut.retry")),
   });
   setShortcutMessage(t("shortcut.return"));
   window.location.assign("shortcuts://run-shortcut?name=HanziHome&input=clipboard");
  } catch {
   if (signal.aborted) return;
   controller.abort();
   onManual(true);
   setShortcutMessage(t("shortcut.launchFailed"));
  } finally {
   setBusy(false);
  }
 }

 async function receiveShortcut() {
  pending.current?.abort();
  setBusy(true);
  setShortcutMessage("");
  try {
   const text = (await navigator.clipboard.readText()).trim();
   if (!text.startsWith("HanziHome/")) {
    setShortcutMessage(t("shortcut.noResult"));
    return;
   }
   onReceive(text);
  } catch {
   onManual(false);
   setShortcutMessage(t("shortcut.paste"));
  } finally {
   setBusy(false);
  }
 }

 return (
  <div className="grid gap-2">
   <div className="flex flex-wrap items-center gap-2">
    <Button
     type="button"
     size="toolbar"
     disabled={busy || disabled}
     onClick={() => void launchShortcut()}
    >
     <Layers data-icon="inline-start" />
     {t("shortcut.run")}
    </Button>
    <Button
     type="button"
     variant="outline"
     size="toolbar"
     disabled={busy || disabled}
     onClick={() => void receiveShortcut()}
    >
     <ClipboardPaste data-icon="inline-start" />
     {t("shortcut.receive")}
    </Button>
   </div>
   <Typography as="p" variant="bodySmall" tone="muted" role="status">
    {shortcutMessage || t("shortcut.hint")}
   </Typography>
   <details className="min-w-0">
    <summary className="cursor-pointer py-1">
     <Typography as="span" variant="bodySmall" weight="bold">
      {t("shortcut.setup")}
     </Typography>
    </summary>
    <ol className="grid list-decimal gap-1.5 pl-5 pt-1">
     {[t("shortcut.create"), t("shortcut.model"), t("shortcut.copy")].map((step) => (
      <li key={step}>
       <Typography variant="bodySmall">{step}</Typography>
      </li>
     ))}
    </ol>
   </details>
  </div>
 );
}

function DailyReadingShortcutPreview({
 preview,
 hasExistingData,
 onSave,
 onCancel,
}: {
 preview: DailyReadingManualEnrichmentParseResult;
 hasExistingData: boolean;
 onSave(): void;
 onCancel(): void;
}) {
 const t = useTranslations("DailyReading");
 return (
  <div className="grid min-w-0 gap-2">
   {preview.ok ? (
    <>
     {preview.translation ? (
      <>
       <Typography weight="bold">{preview.translation.titleVi}</Typography>
       <Typography variant="bodySmall" clamp="two">
        {preview.translation.paragraphs[0]?.vi}
       </Typography>
      </>
     ) : null}
     {preview.vocabulary ? (
      <Typography variant="bodySmall">
       {preview.vocabulary.items
        .slice(0, 5)
        .map((item) => item.hanzi)
        .join(" · ")}
      </Typography>
     ) : null}
     <Typography variant="bodySmall" tone="secondary">
      {t("shortcut.summary", {
       paragraphs: preview.translation?.paragraphs.length ?? 0,
       words: preview.vocabulary?.items.length ?? 0,
      })}
     </Typography>
     {hasExistingData ? (
      <Typography variant="bodySmall" tone="warning">
       {t("shortcut.replace")}
      </Typography>
     ) : null}
     {preview.warnings.map((message) => (
      <Typography key={message} variant="caption" tone="warning">
       {message}
      </Typography>
     ))}
    </>
   ) : (
    <Typography role="alert" variant="bodySmall" tone="danger">
     {preview.error}
    </Typography>
   )}
   <div className="flex flex-wrap gap-2">
    {preview.ok ? (
     <Button type="button" size="toolbar" onClick={onSave}>
      <Save data-icon="inline-start" />
      {t("shortcut.save")}
     </Button>
    ) : null}
    <Button type="button" variant="outline" size="toolbar" onClick={onCancel}>
     {t("shortcut.cancel")}
    </Button>
   </div>
  </div>
 );
}
