"use client";

import { FileText, History, Settings, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/actions/button";
import { PageHeader } from "@/components/ui/layout/page-header";
import { Tabs, TabsContent } from "@/components/ui/navigation/tabs";
import { Typography } from "@/components/ui/display/typography";
import { Link, usePathname, useRouter } from "@/i18n/navigation";

import { DailyReadingActivityLog } from "@/features/daily-reading/components/DailyReadingActivityLog";
import { DailyReadingArticleList } from "@/features/daily-reading/components/DailyReadingArticleList";
import { DailyReadingManualFetchCard } from "@/features/daily-reading/components/DailyReadingManualFetchCard";
import {
 filterDailyReadingArticles,
 type LibraryView,
} from "@/features/daily-reading/components/daily-reading-library-utils";
import { clearDailyReadingHistory } from "@/features/daily-reading/local/daily-reading-storage.client";
import {
 captureDailyReadingNow,
 useDailyReadingLibrary,
 useDailyReadingSettings,
} from "@/features/daily-reading/services/daily-reading.client";
import type { DailyReading } from "@/features/daily-reading/model/daily-reading.schemas";
import { buildDailyReadingActivityEntries } from "@/features/daily-reading/model/daily-reading-view-model";

export { DailyReadingView } from "@/features/daily-reading/components/DailyReadingView";

export function DailyReadingLibrary() {
 const t = useTranslations("DailyReading");
 const locale = useLocale();
 const router = useRouter();
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const library = useDailyReadingLibrary();
 const { settings, update } = useDailyReadingSettings();
 const [capturing, setCapturing] = useState(false);
 const view: LibraryView = searchParams.get("view") === "activity" ? "activity" : "articles";
 const activityEntries = useMemo(
  () =>
   buildDailyReadingActivityEntries({
    items: library.items,
    captureRuns: library.captureRuns,
    enrichmentRuns: library.enrichmentRuns,
   }),
  [library.captureRuns, library.enrichmentRuns, library.items],
 );
 const dateFormatter = useMemo(
  () =>
   new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
   }),
  [locale],
 );

 function readingHref(id: string) {
  const next = new URLSearchParams(searchParams.toString());
  next.set("generated", id);
  return `${pathname}?${next.toString()}`;
 }

 function setView(nextView: LibraryView) {
  const next = new URLSearchParams(searchParams.toString());
  if (nextView === "articles") next.delete("view");
  else next.set("view", nextView);
  router.push(`${pathname}${next.size > 0 ? `?${next.toString()}` : ""}`, { scroll: false });
 }

 const [articleSearchQuery, setArticleSearchQuery] = useState("");
 const filteredArticles = useMemo(
  () => filterDailyReadingArticles(library.items, articleSearchQuery),
  [library.items, articleSearchQuery],
 );

 function openSavedArticle(reading: DailyReading) {
  router.push(readingHref(reading.id), { scroll: false });
 }

 async function captureArticle() {
  setCapturing(true);
  try {
   const reading = await captureDailyReadingNow("manual");
   toast.success(t("settings.toast.articleReady", { title: reading.article.titleZh }));
   openSavedArticle(reading);
  } catch (error) {
   toast.error(error instanceof Error ? error.message : t("settings.toast.captureFailed"));
  } finally {
   setCapturing(false);
  }
 }

 return (
  <div className="grid min-w-0 gap-4">
   <PageHeader
    eyebrow={t("header.eyebrow")}
    title={t("header.title")}
    description={t("library.description")}
    actions={
     <Button type="button" variant="outline" size="toolbar" asChild>
      <Link href="/settings?section=ai&panel=daily-reading" prefetch={false}>
       <Settings data-icon="inline-start" />
       {t("actions.openSettings")}
      </Link>
     </Button>
    }
   />

   <DailyReadingManualFetchCard
    settings={settings}
    updateSettings={update}
    capturingNews={capturing}
    onCaptureNews={() => void captureArticle()}
    onArticleSaved={openSavedArticle}
   />

   <Tabs
    value={view}
    items={[
     { key: "articles", label: t("library.tabs.articles"), icon: FileText },
     { key: "activity", label: t("library.tabs.activity"), icon: History },
    ]}
    onValueChange={setView}
    aria-label={t("library.tabs.aria")}
   >
    <TabsContent value="articles" className="pt-3">
     <DailyReadingArticleList
      libraryCount={library.items.length}
      filteredArticles={filteredArticles}
      articleSearchQuery={articleSearchQuery}
      onArticleSearchQueryChange={setArticleSearchQuery}
      readingHref={readingHref}
      dateFormatter={dateFormatter}
     />
    </TabsContent>
    <TabsContent value="activity" className="pt-3">
     <div className="grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
       <div className="grid gap-1">
        <Typography as="h2" variant="sectionTitle" weight="bold">
         {t("activity.title")}
        </Typography>
        <Typography variant="bodySmall" tone="muted">
         {t("activity.description")}
        </Typography>
       </div>
       {activityEntries.length > 0 ? (
        <Button
         type="button"
         variant="outline"
         size="toolbar"
         onClick={() => {
          const cleared = clearDailyReadingHistory();
          if (cleared > 0) toast.success(t("activity.historyCleared"));
         }}
        >
         <Trash2 data-icon="inline-start" />
         {t("activity.clearHistory")}
        </Button>
       ) : null}
      </div>
      <DailyReadingActivityLog
       entries={activityEntries}
       articleHref={readingHref}
       retrying={capturing}
       onRetryCapture={() => void captureArticle()}
      />
     </div>
    </TabsContent>
   </Tabs>
  </div>
 );
}
