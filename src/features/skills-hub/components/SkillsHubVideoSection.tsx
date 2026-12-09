"use client";

import { useState } from "react";
import { AudioLines, Play, RefreshCw } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { QueryErrorCard } from "@/components/ui/feedback/query-error-card";
import { Card } from "@/components/ui/layout/card";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { YoutubeLinkForm } from "@/features/youtube-shadowing/components/YoutubeLinkForm";
import { useShadowingProgressHistory } from "@/features/youtube-shadowing/hooks/useShadowingProgressHistory";
import { useShadowingVideoSuggestions } from "@/features/youtube-shadowing/hooks/useShadowingVideoSuggestions";
import {
 shadowingVideoTopicSchema,
 type ShadowingVideoTopic,
} from "@/features/youtube-shadowing/model/video-suggestions.schemas";
import { Link } from "@/i18n/navigation";

import { SkillsHubHostCompetition } from "./SkillsHubHostCompetition";
import { VideoThumbnail } from "./VideoThumbnail";

const MAX_PRACTICED_VIDEOS = 4;
const NOW_UPDATE_INTERVAL_MS = 60_000;

export function SkillsHubVideoSection() {
 const t = useTranslations("SkillsHub.video");
 const format = useFormatter();
 const now = useNow({ updateInterval: NOW_UPDATE_INTERVAL_MS });
 const [topic, setTopic] = useState<ShadowingVideoTopic>(shadowingVideoTopicSchema.enum.broadcast);
 // The fixed practice set replaces the topic suggestions while it is open.
 const [collectionOpen, setCollectionOpen] = useState(false);
 const { history } = useShadowingProgressHistory();
 const suggestions = useShadowingVideoSuggestions(topic);

 const practiced = history ?? [];
 const current = practiced[0];
 const earlier = practiced.slice(1, 1 + MAX_PRACTICED_VIDEOS);
 const practicedVideoIds = new Set(practiced.map((progress) => progress.videoId));
 const freshVideos = suggestions.data?.videos.filter(
  (video) => !practicedVideoIds.has(video.videoId),
 );
 const unavailableChannelCount = suggestions.data?.unavailableChannelCount ?? 0;

 return (
  <Card variant="section" padding="lg" className="flex min-w-0 flex-col gap-4 xl:min-h-0">
   <div className="flex min-w-0 items-start gap-3">
    <IconTile tone="accent" size="md">
     <AudioLines aria-hidden="true" />
    </IconTile>
    <div className="grid min-w-0 flex-1 gap-1">
     <Typography as="h2" variant="sectionTitle">
      {t("title")}
     </Typography>
     <Typography as="p" variant="bodySmall" tone="secondary">
      {t("description")}
     </Typography>
    </div>
   </div>

   <div className="grid min-w-0 gap-3 2xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] 2xl:items-start">
    <div
     role="group"
     aria-label={t("topicsAria")}
     className="flex min-w-0 gap-2 overflow-x-auto pb-1 scrollbar-soft sm:flex-wrap sm:overflow-visible sm:pb-0"
    >
     {shadowingVideoTopicSchema.options.map((option) => (
      <Chip
       key={option}
       pressed={!collectionOpen && option === topic}
       onClick={() => {
        setTopic(option);
        setCollectionOpen(false);
       }}
      >
       {t(`topics.${option}`)}
      </Chip>
     ))}
     <Chip pressed={collectionOpen} onClick={() => setCollectionOpen(true)}>
      {t("hostCompetition.chip")}
     </Chip>
    </div>
    <YoutubeLinkForm density="compact" />
   </div>

   {current ? (
    <Card variant="subtle" padding="md" asChild>
     <section
      aria-label={t("continue.label")}
      className="grid min-w-0 gap-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center"
     >
      <div className="hidden sm:block">
       <VideoThumbnail videoId={current.videoId} />
      </div>
      <div className="grid min-w-0 gap-2">
       <Typography as="p" variant="overline" tone="muted">
        {current.segments.length > 0
         ? t("continue.progress", {
            current: Math.min(current.sentenceIndex, current.segments.length),
            total: current.segments.length,
           })
         : t("continue.label")}
       </Typography>
       <HanziText as="h3" size="medium" wrapping="breakWords">
        {current.title || t("untitled")}
       </HanziText>
       <div>
        <Button asChild size="toolbar">
         <Link
          href={{ pathname: "/shadowing", query: { v: current.videoId, mode: current.mode } }}
          prefetch={false}
         >
          <Play data-icon="inline-start" aria-hidden="true" />
          {t("continue.action", { sentence: current.sentenceIndex + 1 })}
         </Link>
        </Button>
       </div>
      </div>
     </section>
    </Card>
   ) : null}

   <div className="flex min-w-0 flex-col gap-3 xl:min-h-0 xl:flex-1" aria-live="polite">
    {collectionOpen ? (
     <SkillsHubHostCompetition practiced={practiced} />
    ) : suggestions.isPending ? (
     <AppLoading
      variant="section"
      label={t("suggestions.loading", { topic: t(`topics.${topic}`) })}
     />
    ) : suggestions.isError ? (
     <QueryErrorCard
      title={t("suggestions.errorTitle")}
      description={t("suggestions.errorDescription")}
      retryLabel={t("suggestions.retry")}
      onRetry={() => void suggestions.refetch()}
     />
    ) : freshVideos && freshVideos.length > 0 ? (
     <>
      <ul className="grid max-h-[26rem] min-w-0 content-start gap-3 overflow-y-auto overscroll-contain p-0.5 scrollbar-soft sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 xl:max-h-none xl:min-h-0 xl:flex-1">
       {freshVideos.map((video) => (
        <li key={video.videoId} className="min-w-0">
         <Card variant="interactive" padding="sm" asChild>
          <Link
           href={{ pathname: "/shadowing", query: { v: video.videoId } }}
           prefetch={false}
           className="grid h-full min-w-0 grid-cols-[7rem_minmax(0,1fr)] content-start items-start gap-x-3 gap-y-2 sm:grid-cols-1"
          >
           <VideoThumbnail videoId={video.videoId} />
           <span className="grid min-w-0 gap-1">
            <HanziText as="span" size="small" wrapping="breakWords" clamp="two">
             {video.title}
            </HanziText>
            <Typography as="span" variant="caption" tone="muted">
             {t("suggestions.meta", {
              channel: video.channelTitle,
              published: format.relativeTime(new Date(video.publishedAt), { now }),
             })}
            </Typography>
           </span>
          </Link>
         </Card>
        </li>
       ))}
      </ul>
      {unavailableChannelCount > 0 ? (
       <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Typography as="p" variant="caption" tone="muted" className="min-w-0 flex-1">
         {t("suggestions.partial", { count: unavailableChannelCount })}
        </Typography>
        <Button
         type="button"
         variant="ghost"
         size="toolbar"
         disabled={suggestions.isFetching}
         onClick={() => void suggestions.refetch()}
        >
         <RefreshCw data-icon="inline-start" aria-hidden="true" />
         {t("suggestions.reload")}
        </Button>
       </div>
      ) : null}
     </>
    ) : (
     <Card variant="subtle" padding="lg" className="grid gap-1">
      <Typography as="h3" variant="cardTitle">
       {t("suggestions.emptyTitle")}
      </Typography>
      <Typography as="p" variant="bodySmall" tone="secondary">
       {t("suggestions.emptyDescription")}
      </Typography>
     </Card>
    )}
   </div>

   {earlier.length > 0 ? (
    <section aria-label={t("practiced.title")} className="grid min-w-0 gap-1">
     <Typography as="h3" variant="overline" tone="muted">
      {t("practiced.title")}
     </Typography>
     <ul className="grid min-w-0">
      {earlier.map((progress) => (
       <li key={progress.videoId} className="min-w-0">
        <Button variant="navigation" align="start" wrap="normal" asChild>
         <Link
          href={{ pathname: "/shadowing", query: { v: progress.videoId, mode: progress.mode } }}
          prefetch={false}
          className="flex w-full min-w-0 items-center gap-3"
         >
          <HanziText as="span" size="small" wrapping="breakWords" className="min-w-0 flex-1">
           {progress.title || t("untitled")}
          </HanziText>
          <Typography as="span" variant="caption" tone="muted" className="shrink-0">
           {t("practiced.meta", {
            saved: format.relativeTime(new Date(progress.savedAt), { now }),
            current: Math.min(progress.sentenceIndex, progress.segments.length),
            total: progress.segments.length,
           })}
          </Typography>
         </Link>
        </Button>
       </li>
      ))}
     </ul>
    </section>
   ) : null}
  </Card>
 );
}
