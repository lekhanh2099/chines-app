"use client";

import { BookOpen, Cpu, ExternalLink, Globe2, RefreshCw, Sparkles } from "lucide-react";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Spinner } from "@/components/ui/feedback/spinner";
import { focusRingClassName } from "@/components/ui/focus-ring";
import { cn } from "@/lib/utils";
import { useRouter } from "@/i18n/navigation";
import {
 captureDailyReadingFromUrlNow,
 useDailyReadingLibrary,
 useDailyReadingSettings,
} from "@/features/daily-reading/services/daily-reading.client";
import type { getDailyReadingNews } from "@/features/daily-reading/source/daily-reading-source.server";

export function DailyReadingNewsList({
 news,
 language,
}: {
 news: Awaited<ReturnType<typeof getDailyReadingNews>>;
 language: string;
}) {
 const t = useTranslations("DailyReading");
 const format = useFormatter();
 const router = useRouter();
 const library = useDailyReadingLibrary();
 const { settings } = useDailyReadingSettings();
 const [activeSection, setActiveSection] = useState("tech");
 const [saving, setSaving] = useState("");
 const [refreshing, startTransition] = useTransition();
 const sections = [
  { key: "tech", label: t("news.tech"), icon: Cpu, items: news.tech },
  { key: "ai", label: t("news.ai"), icon: Sparkles, items: news.ai },
  { key: "world", label: t("news.world"), icon: Globe2, items: news.world },
 ];
 const hasArticles = sections.some((section) => section.items.length > 0);

 async function studyArticle(url: string) {
  setSaving(url);
  try {
   const reading =
    library.items.find((item) => item.source.url === url) ??
    (await captureDailyReadingFromUrlNow({ url, targetLevel: settings.targetLevel }));
   router.push({
    pathname: "/daily-reading",
    query: { view: "news", lang: language, generated: reading.id },
   });
  } catch (error) {
   toast.error(error instanceof Error ? error.message : t("manualFetch.url.failed"));
  } finally {
   setSaving("");
  }
 }

 return (
  <>
   {news.failed > 0 ? (
    <div className="flex flex-wrap items-center gap-2" role="status">
     <Typography variant="bodySmall" tone="muted">
      {hasArticles ? t("news.partial") : t("news.unavailable")}
     </Typography>
     <Button
      type="button"
      variant="outline"
      size="toolbar"
      disabled={refreshing}
      onClick={() => startTransition(() => router.refresh())}
     >
      {refreshing ? <Spinner data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}
      {t("news.retry")}
     </Button>
    </div>
   ) : null}
   {hasArticles ? (
    <div className="grid min-w-0 items-start gap-4 @5xl:grid-cols-3 @5xl:gap-6">
     <SegmentedControl
      className="@5xl:hidden"
      unframed
      layout="wrap"
      aria-label={t("manualFetch.topicLabel")}
      items={sections}
      value={activeSection}
      onChange={setActiveSection}
     />
     {sections.map(({ key, label, icon: Icon, items }) => {
      const stories = items.map((item, index) => (
       <article
        key={item.url}
        className={cn(
         "grid min-w-0 gap-1",
         index === 0 && item.imageUrl && "@2xl:@max-5xl:sticky @2xl:@max-5xl:top-4",
         index > 0 && "border-t border-border-subtle pt-4",
         index === 1 && "@2xl:@max-5xl:border-t-0 @2xl:@max-5xl:pt-0",
        )}
       >
        <a
         href={item.url}
         target="_blank"
         rel="noreferrer"
         className={cn("group grid min-w-0 gap-3", focusRingClassName)}
        >
         {index === 0 && item.imageUrl ? (
          <Image
           src={item.imageUrl}
           alt=""
           unoptimized
           width={640}
           height={360}
           loading={key === activeSection ? "eager" : "lazy"}
           referrerPolicy="no-referrer"
           className="aspect-video w-full rounded-lg object-cover @max-md:max-h-40"
           onError={(event) => {
            event.currentTarget.hidden = true;
           }}
          />
         ) : null}
         <div className="grid min-w-0 gap-1.5">
          <Typography
           as="h3"
           lang={language}
           variant={index === 0 ? "sectionTitle" : "cardTitle"}
           weight="bold"
           leading="snug"
           wrapping="breakWords"
           stateTone="groupAccent"
          >
           {item.title}
          </Typography>
          {item.summary ? (
           <Typography
            as="p"
            lang={language}
            variant="bodySmall"
            tone="secondary"
            weight="normal"
            leading="relaxed"
            wrapping="breakWords"
           >
            {item.summary}
           </Typography>
          ) : null}
          <Typography
           as="span"
           variant="caption"
           tone="muted"
           className="flex flex-wrap items-center gap-1.5"
          >
           {item.publisher} ·{" "}
           <time dateTime={item.publishedAt}>
            {format.dateTime(new Date(item.publishedAt), {
             day: "2-digit",
             month: "2-digit",
             hour: "2-digit",
             minute: "2-digit",
            })}
           </time>
           <ExternalLink className="size-3" aria-hidden="true" />
          </Typography>
         </div>
        </a>
        {language === "zh" ? (
         <Button
          type="button"
          variant="ghost"
          size="compact"
          className="justify-self-start"
          disabled={saving !== ""}
          onClick={() => void studyArticle(item.url)}
         >
          {saving === item.url ? (
           <Spinner data-icon="inline-start" />
          ) : (
           <BookOpen data-icon="inline-start" />
          )}
          {library.items.some((reading) => reading.source.url === item.url)
           ? t("news.open")
           : t("news.study")}
         </Button>
        ) : null}
       </article>
      ));
      return (
       <section
        key={key}
        className={cn("min-w-0 gap-4 @5xl:grid", key === activeSection ? "grid" : "hidden")}
       >
        <Typography
         as="h2"
         variant="cardTitle"
         tone="accent"
         className="sr-only @5xl:not-sr-only @5xl:flex @5xl:items-center @5xl:gap-2"
        >
         <Icon className="size-4" aria-hidden="true" />
         {label}
        </Typography>
        {items.length === 0 ? (
         <Typography variant="bodySmall" tone="muted">
          {t("news.empty")}
         </Typography>
        ) : (
         <div className="grid min-w-0 items-start gap-4 @2xl:@max-5xl:grid-cols-2 @2xl:@max-5xl:gap-x-6">
          {stories[0]}
          {stories.length > 1 ? (
           <div
            className={cn("grid min-w-0 gap-4", !items[0]?.imageUrl && "@2xl:@max-5xl:contents")}
           >
            {stories.slice(1)}
           </div>
          ) : null}
         </div>
        )}
       </section>
      );
     })}
    </div>
   ) : null}
  </>
 );
}
