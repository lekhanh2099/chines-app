"use client";

import {
 ChevronDown,
 ChevronUp,
 FileText,
 Link2,
 Plus,
 Search,
 Settings,
 SlidersHorizontal,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { Checkbox } from "@/components/ui/forms/checkbox";
import { Chip } from "@/components/ui/actions/chip";
import { Input } from "@/components/ui/forms/input";
import { Label } from "@/components/ui/forms/label";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import {
 Select,
 SelectContent,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Separator } from "@/components/ui/layout/separator";
import { Spinner } from "@/components/ui/feedback/spinner";
import { Textarea } from "@/components/ui/forms/textarea";
import { Typography } from "@/components/ui/display/typography";
import { Link } from "@/i18n/navigation";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 dailyReadingSourceCatalog,
 type DailyReadingSourceId,
} from "@/features/daily-reading/source/daily-reading-source-catalog";
import {
 dailyReadingFreshnessDaysSchema,
 dailyReadingLengthPreferenceSchema,
 dailyReadingSettingsSchema,
 dailyReadingTopicSchema,
 type DailyReading,
 type DailyReadingLevel,
 type DailyReadingSettings,
 type DailyReadingTopic,
} from "@/features/daily-reading/model/daily-reading.schemas";
import {
 captureDailyReadingFromUrlNow,
 saveManualDailyReadingText,
} from "@/features/daily-reading/services/daily-reading.client";
import { getTopicTranslationKey } from "@/features/daily-reading/components/daily-reading-settings-utils";

type ManualFetchMode = "news" | "url" | "paste";

type DailyReadingManualFetchCardProps = {
 settings: DailyReadingSettings;
 updateSettings(patch: Partial<DailyReadingSettings>): void;
 capturingNews: boolean;
 onCaptureNews(): void;
 onArticleSaved(reading: DailyReading): void;
};

const AUTO_TOPIC_VALUE = "auto";

export function DailyReadingManualFetchCard({
 settings,
 updateSettings,
 capturingNews,
 onCaptureNews,
 onArticleSaved,
}: DailyReadingManualFetchCardProps) {
 const t = useTranslations("DailyReading");
 const [mode, setMode] = useState<ManualFetchMode>("news");

 const [open, setOpen] = useState(false);

 function togglePanel(next: ManualFetchMode) {
  setOpen(!open || (mode === "news") !== (next === "news"));
  setMode(next);
 }

 return (
  <div className="grid min-w-0 gap-3">
   <div className="flex flex-wrap items-center gap-2">
    <Button type="button" size="toolbar" onClick={onCaptureNews} disabled={capturingNews}>
     {capturingNews ? <Spinner data-icon="inline-start" /> : <Search data-icon="inline-start" />}
     {capturingNews ? t("actions.findingArticle") : t("actions.findNewArticle")}
    </Button>
    <Button
     type="button"
     variant="outline"
     size="toolbar"
     aria-expanded={open && mode !== "news"}
     aria-controls="manual-fetch-panel"
     onClick={() => togglePanel("url")}
    >
     <Plus data-icon="inline-start" />
     {t("manualFetch.title")}
    </Button>
    <Button
     type="button"
     variant="ghost"
     size="toolbar"
     aria-expanded={open && mode === "news"}
     aria-controls="manual-fetch-panel"
     onClick={() => togglePanel("news")}
    >
     <SlidersHorizontal data-icon="inline-start" />
     {t("manualFetch.modes.news")}
    </Button>
   </div>
   {open ? (
    <Card id="manual-fetch-panel" variant="subtle" padding="md" className="grid min-w-0 gap-4">
     {mode === "news" ? (
      <ManualNewsFetchPanel settings={settings} updateSettings={updateSettings} />
     ) : (
      <>
       <SegmentedControl<ManualFetchMode>
        value={mode}
        onChange={setMode}
        layout="wrap"
        className="w-auto justify-self-start"
        aria-label={t("manualFetch.modesAria")}
        items={[
         { key: "url", label: t("manualFetch.modes.url"), icon: Link2 },
         { key: "paste", label: t("manualFetch.modes.paste"), icon: FileText },
        ]}
       />
       {mode === "url" ? (
        <ManualUrlFetchForm defaultLevel={settings.targetLevel} onArticleSaved={onArticleSaved} />
       ) : (
        <ManualTextPasteForm defaultLevel={settings.targetLevel} onArticleSaved={onArticleSaved} />
       )}
      </>
     )}
    </Card>
   ) : null}
  </div>
 );
}

function ManualNewsFetchPanel({
 settings,
 updateSettings,
}: {
 settings: DailyReadingSettings;
 updateSettings(patch: Partial<DailyReadingSettings>): void;
}) {
 const t = useTranslations("DailyReading");
 const [filtersOpen, setFiltersOpen] = useState(false);

 function savePatch(patch: Partial<DailyReadingSettings>) {
  try {
   updateSettings(patch);
  } catch {
   toast.error(t("settings.toast.settingFailed"));
  }
 }

 function toggleTopic(topic: DailyReadingTopic) {
  const selected = settings.selectedTopics.includes(topic);
  if (selected && settings.selectedTopics.length === 1) {
   toast.info(t("settings.advanced.atLeastOneTopic"));
   return;
  }
  savePatch({
   selectedTopics: selected
    ? settings.selectedTopics.filter((item) => item !== topic)
    : [...settings.selectedTopics, topic],
  });
 }

 function toggleSource(sourceId: DailyReadingSourceId, checked: boolean) {
  const selected = settings.selectedSources.includes(sourceId);
  if (!checked && selected && settings.selectedSources.length === 1) {
   toast.info(t("settings.advanced.atLeastOneSource"));
   return;
  }
  savePatch({
   selectedSources: checked
    ? selected
     ? settings.selectedSources
     : [...settings.selectedSources, sourceId]
    : settings.selectedSources.filter((item) => item !== sourceId),
  });
 }

 return (
  <div className="grid gap-4">
   <div className="grid gap-3 sm:grid-cols-3">
    <div className="grid gap-1.5">
     <Label htmlFor="manual-fetch-level" variant="label" weight="semibold">
      {t("settings.capture.levelLabel")}
     </Label>
     <Select
      value={settings.targetLevel}
      onValueChange={(value) =>
       savePatch({ targetLevel: dailyReadingSettingsSchema.shape.targetLevel.parse(value) })
      }
     >
      <SelectTrigger id="manual-fetch-level" width="full">
       <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
       <SelectItem value="HSK4">HSK 4</SelectItem>
       <SelectItem value="HSK5">HSK 5</SelectItem>
       <SelectItem value="HSK6">HSK 6</SelectItem>
      </SelectContent>
     </Select>
    </div>

    <div className="grid gap-1.5">
     <Label htmlFor="manual-fetch-length" variant="label" weight="semibold">
      {t("settings.advanced.lengthLabel")}
     </Label>
     <Select
      value={settings.preferredLength}
      onValueChange={(value) =>
       savePatch({ preferredLength: dailyReadingLengthPreferenceSchema.parse(value) })
      }
     >
      <SelectTrigger id="manual-fetch-length" width="full">
       <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
       <SelectItem value="any">{t("settings.advanced.lengthAny")}</SelectItem>
       <SelectItem value="short">{t("settings.advanced.lengthShort")}</SelectItem>
       <SelectItem value="medium">{t("settings.advanced.lengthMedium")}</SelectItem>
       <SelectItem value="long">{t("settings.advanced.lengthLong")}</SelectItem>
      </SelectContent>
     </Select>
    </div>

    <div className="grid gap-1.5">
     <Label htmlFor="manual-fetch-freshness" variant="label" weight="semibold">
      {t("settings.advanced.freshnessLabel")}
     </Label>
     <Select
      value={String(settings.freshnessDays)}
      onValueChange={(value) =>
       savePatch({ freshnessDays: dailyReadingFreshnessDaysSchema.parse(Number(value)) })
      }
     >
      <SelectTrigger id="manual-fetch-freshness" width="full">
       <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
       <SelectItem value="1">{t("settings.advanced.freshness1")}</SelectItem>
       <SelectItem value="3">{t("settings.advanced.freshness3")}</SelectItem>
       <SelectItem value="7">{t("settings.advanced.freshness7")}</SelectItem>
       <SelectItem value="14">{t("settings.advanced.freshness14")}</SelectItem>
      </SelectContent>
     </Select>
    </div>
   </div>

   <div className="flex flex-wrap items-center justify-between gap-2">
    <Button
     type="button"
     variant="outline"
     size="toolbar"
     aria-expanded={filtersOpen}
     aria-controls="manual-fetch-topic-source-filters"
     onClick={() => setFiltersOpen((value) => !value)}
    >
     {filtersOpen ? (
      <ChevronUp data-icon="inline-start" />
     ) : (
      <ChevronDown data-icon="inline-start" />
     )}
     {t("manualFetch.news.filterSummary", {
      topics: settings.selectedTopics.length,
      totalTopics: dailyReadingTopicSchema.options.length,
      sources: settings.selectedSources.length,
      totalSources: dailyReadingSourceCatalog.length,
     })}
    </Button>

    <Button variant="ghost" size="toolbar" asChild>
     <Link href="/settings?section=ai&panel=daily-reading" prefetch={false}>
      <Settings data-icon="inline-start" />
      {t("actions.openSettings")}
     </Link>
    </Button>
   </div>

   {filtersOpen ? (
    <div id="manual-fetch-topic-source-filters" className="grid gap-4 pt-1">
     <Separator />
     <div className="grid gap-2">
      <Typography weight="semibold">{t("settings.advanced.topicsTitle")}</Typography>
      <div className="flex flex-wrap gap-2">
       {dailyReadingTopicSchema.options.map((topic) => (
        <Chip
         key={topic}
         size="touch"
         pressed={settings.selectedTopics.includes(topic)}
         onClick={() => toggleTopic(topic)}
        >
         {t(getTopicTranslationKey(topic))}
        </Chip>
       ))}
      </div>
     </div>

     <div className="grid gap-2">
      <Typography weight="semibold">{t("settings.advanced.sourcesTitle")}</Typography>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
       {dailyReadingSourceCatalog.map((source) => {
        const id = `manual-fetch-source-${source.id}`;
        const selected = settings.selectedSources.includes(source.id);
        return (
         <div key={source.id} className="flex min-h-10 min-w-0 items-center gap-2.5">
          <Checkbox
           id={id}
           checked={selected}
           onCheckedChange={(checked) => toggleSource(source.id, checked === true)}
          />
          <Label htmlFor={id} variant="label" weight="medium" className="min-w-0">
           <HanziText as="span" size="inherit">
            {source.publisherLabelZh}
           </HanziText>
          </Label>
         </div>
        );
       })}
      </div>
     </div>
    </div>
   ) : null}
  </div>
 );
}

function ManualUrlFetchForm({
 defaultLevel,
 onArticleSaved,
}: {
 defaultLevel: DailyReadingLevel;
 onArticleSaved(reading: DailyReading): void;
}) {
 const t = useTranslations("DailyReading");
 const [urlInput, setUrlInput] = useState("");
 const [urlTopic, setUrlTopic] = useState<string>(AUTO_TOPIC_VALUE);
 const [urlLevelOverride, setUrlLevelOverride] = useState<DailyReadingLevel | null>(null);
 const urlLevel = urlLevelOverride ?? defaultLevel;
 const [capturingUrl, setCapturingUrl] = useState(false);

 async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const trimmedUrl = urlInput.trim();
  if (trimmedUrl.length === 0) return;
  setCapturingUrl(true);
  try {
   const parsedTopic =
    urlTopic === AUTO_TOPIC_VALUE ? undefined : dailyReadingTopicSchema.parse(urlTopic);
   const reading = await captureDailyReadingFromUrlNow({
    url: trimmedUrl,
    topic: parsedTopic,
    targetLevel: urlLevel,
   });
   setUrlInput("");
   toast.success(t("settings.toast.articleReady", { title: reading.article.titleZh }));
   onArticleSaved(reading);
  } catch (error) {
   toast.error(error instanceof Error ? error.message : t("manualFetch.url.failed"));
  } finally {
   setCapturingUrl(false);
  }
 }

 return (
  <form className="grid gap-3" onSubmit={(event) => void handleSubmit(event)}>
   <div className="grid gap-1.5">
    <Label htmlFor="manual-fetch-url-input" variant="label" weight="semibold">
     {t("manualFetch.url.label")}
    </Label>
    <Input
     id="manual-fetch-url-input"
     type="url"
     required
     value={urlInput}
     onChange={(event) => setUrlInput(event.target.value)}
     placeholder={t("manualFetch.url.placeholder")}
    />
   </div>

   <div className="grid gap-3 sm:grid-cols-2">
    <div className="grid gap-1.5">
     <Label htmlFor="manual-fetch-url-topic" variant="label" weight="semibold">
      {t("manualFetch.topicLabel")}
     </Label>
     <Select value={urlTopic} onValueChange={setUrlTopic}>
      <SelectTrigger id="manual-fetch-url-topic" width="full">
       <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
       <SelectItem value={AUTO_TOPIC_VALUE}>{t("manualFetch.url.autoTopic")}</SelectItem>
       {dailyReadingTopicSchema.options.map((topic) => (
        <SelectItem key={topic} value={topic}>
         {t(getTopicTranslationKey(topic))}
        </SelectItem>
       ))}
      </SelectContent>
     </Select>
    </div>

    <div className="grid gap-1.5">
     <Label htmlFor="manual-fetch-url-level" variant="label" weight="semibold">
      {t("settings.capture.levelLabel")}
     </Label>
     <Select
      value={urlLevel}
      onValueChange={(value) =>
       setUrlLevelOverride(dailyReadingSettingsSchema.shape.targetLevel.parse(value))
      }
     >
      <SelectTrigger id="manual-fetch-url-level" width="full">
       <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
       <SelectItem value="HSK4">HSK 4</SelectItem>
       <SelectItem value="HSK5">HSK 5</SelectItem>
       <SelectItem value="HSK6">HSK 6</SelectItem>
      </SelectContent>
     </Select>
    </div>
   </div>

   <div className="flex flex-wrap items-center justify-between gap-2">
    <Typography variant="caption" tone="muted">
     {t("manualFetch.url.hint")}
    </Typography>
    <Button type="submit" size="toolbar" disabled={capturingUrl || urlInput.trim().length === 0}>
     {capturingUrl ? <Spinner data-icon="inline-start" /> : <Link2 data-icon="inline-start" />}
     {capturingUrl ? t("manualFetch.url.loading") : t("manualFetch.url.submit")}
    </Button>
   </div>
  </form>
 );
}

function ManualTextPasteForm({
 defaultLevel,
 onArticleSaved,
}: {
 defaultLevel: DailyReadingLevel;
 onArticleSaved(reading: DailyReading): void;
}) {
 const t = useTranslations("DailyReading");
 const [pasteTitle, setPasteTitle] = useState("");
 const [pastePublisher, setPastePublisher] = useState("");
 const [pasteTopic, setPasteTopic] = useState<DailyReadingTopic>("society");
 const [pasteLevelOverride, setPasteLevelOverride] = useState<DailyReadingLevel | null>(null);
 const pasteLevel = pasteLevelOverride ?? defaultLevel;
 const [pasteBody, setPasteBody] = useState("");
 const [pasteError, setPasteError] = useState("");

 function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  try {
   const reading = saveManualDailyReadingText({
    titleZh: pasteTitle,
    bodyZh: pasteBody,
    publisher: pastePublisher,
    topic: pasteTopic,
    targetLevel: pasteLevel,
   });
   setPasteTitle("");
   setPastePublisher("");
   setPasteBody("");
   setPasteError("");
   toast.success(t("settings.toast.articleReady", { title: reading.article.titleZh }));
   onArticleSaved(reading);
  } catch (error) {
   setPasteError(error instanceof Error ? error.message : t("manualFetch.paste.failed"));
  }
 }

 return (
  <form className="grid gap-3" onSubmit={handleSubmit}>
   <div className="grid gap-3 sm:grid-cols-2">
    <div className="grid gap-1.5">
     <Label htmlFor="manual-paste-title" variant="label" weight="semibold">
      {t("manualFetch.paste.titleLabel")}
     </Label>
     <Input
      id="manual-paste-title"
      value={pasteTitle}
      onChange={(event) => setPasteTitle(event.target.value)}
      placeholder={t("manualFetch.paste.titlePlaceholder")}
     />
    </div>

    <div className="grid gap-1.5">
     <Label htmlFor="manual-paste-publisher" variant="label" weight="semibold">
      {t("manualFetch.paste.publisherLabel")}
     </Label>
     <Input
      id="manual-paste-publisher"
      value={pastePublisher}
      onChange={(event) => setPastePublisher(event.target.value)}
      placeholder={t("manualFetch.paste.publisherPlaceholder")}
     />
    </div>
   </div>

   <div className="grid gap-3 sm:grid-cols-2">
    <div className="grid gap-1.5">
     <Label htmlFor="manual-paste-topic" variant="label" weight="semibold">
      {t("manualFetch.topicLabel")}
     </Label>
     <Select
      value={pasteTopic}
      onValueChange={(value) => setPasteTopic(dailyReadingTopicSchema.parse(value))}
     >
      <SelectTrigger id="manual-paste-topic" width="full">
       <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
       {dailyReadingTopicSchema.options.map((topic) => (
        <SelectItem key={topic} value={topic}>
         {t(getTopicTranslationKey(topic))}
        </SelectItem>
       ))}
      </SelectContent>
     </Select>
    </div>

    <div className="grid gap-1.5">
     <Label htmlFor="manual-paste-level" variant="label" weight="semibold">
      {t("settings.capture.levelLabel")}
     </Label>
     <Select
      value={pasteLevel}
      onValueChange={(value) =>
       setPasteLevelOverride(dailyReadingSettingsSchema.shape.targetLevel.parse(value))
      }
     >
      <SelectTrigger id="manual-paste-level" width="full">
       <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
       <SelectItem value="HSK4">HSK 4</SelectItem>
       <SelectItem value="HSK5">HSK 5</SelectItem>
       <SelectItem value="HSK6">HSK 6</SelectItem>
      </SelectContent>
     </Select>
    </div>
   </div>

   <div className="grid gap-1.5">
    <Label htmlFor="manual-paste-body" variant="label" weight="semibold">
     {t("manualFetch.paste.bodyLabel")}
    </Label>
    <Textarea
     id="manual-paste-body"
     font="hanzi"
     density="comfortable"
     rows={6}
     required
     value={pasteBody}
     onChange={(event) => {
      setPasteBody(event.target.value);
      if (pasteError) setPasteError("");
     }}
     placeholder={t("manualFetch.paste.bodyPlaceholder")}
     aria-invalid={pasteError.length > 0}
    />
   </div>

   {pasteError ? (
    <Typography as="p" variant="bodySmall" tone="danger" role="alert">
     {pasteError}
    </Typography>
   ) : null}

   <div className="flex flex-wrap items-center justify-between gap-2">
    <Typography variant="caption" tone="muted">
     {t("manualFetch.paste.hint")}
    </Typography>
    <Button type="submit" size="toolbar" disabled={pasteBody.trim().length === 0}>
     <FileText data-icon="inline-start" />
     {t("manualFetch.paste.submit")}
    </Button>
   </div>
  </form>
 );
}
