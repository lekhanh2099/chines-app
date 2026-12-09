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
import { SkillsHubVideoList } from "./SkillsHubVideoList";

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
 const practicedVideoIds = new Set(practiced.map((progress) => progress.videoId));
 const freshVideos = suggestions.data?.videos.filter(
  (video) => !practicedVideoIds.has(video.videoId),
 );
 const unavailableChannelCount = suggestions.data?.unavailableChannelCount ?? 0;

 const suggestionItems = (freshVideos ?? []).map((video) => ({
  videoId: video.videoId,
  title: video.title,
  started: false,
  meta: t("suggestions.meta", {
   channel: video.channelTitle,
   published: format.relativeTime(new Date(video.publishedAt), { now }),
  }),
 }));

 const showsSuggestionList = !collectionOpen && suggestions.isSuccess && suggestionItems.length > 0;
 const topicChips = (
  <div role="group" aria-label={t("topicsAria")} className="flex min-w-0 flex-wrap gap-2">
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
 );

 return (
  <Card variant="section" padding="md" className="@container grid min-w-0 gap-3">
   <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
    <IconTile tone="accent" size="sm">
     <AudioLines aria-hidden="true" />
    </IconTile>
    <div className="min-w-0 flex-1">
     <Typography as="h2" variant="sectionTitle">
      {t("title")}
     </Typography>
    </div>
    <div className="w-full min-w-0 @2xl:w-88">
     <YoutubeLinkForm density="compact" />
    </div>
   </div>

   {current ? (
    <Card variant="subtle" padding="sm" asChild>
     <section
      aria-label={t("continue.label")}
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2"
     >
      <div className="grid min-w-0 flex-[1_1_14rem] gap-0.5">
       <Typography as="p" variant="overline" tone="muted">
        {current.segments.length > 0
         ? t("continue.progress", {
            current: Math.min(current.sentenceIndex, current.segments.length),
            total: current.segments.length,
           })
         : t("continue.label")}
       </Typography>
       <HanziText as="h3" size="small" wrapping="breakWords" clamp="one">
        {current.title || t("untitled")}
       </HanziText>
      </div>
      <Button asChild size="toolbar">
       <Link
        href={{ pathname: "/shadowing", query: { v: current.videoId, mode: current.mode } }}
        prefetch={false}
       >
        <Play data-icon="inline-start" aria-hidden="true" />
        {t("continue.action", { sentence: current.sentenceIndex + 1 })}
       </Link>
      </Button>
     </section>
    </Card>
   ) : null}

   <div className="grid min-w-0 gap-2" aria-live="polite">
    {/* The suggestion list carries the topic chips beside its pager. */}
    {showsSuggestionList ? null : topicChips}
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
    ) : suggestionItems.length > 0 ? (
     <>
      {/* A new topic starts again from its first page. */}
      <SkillsHubVideoList
       key={topic}
       label={t(`topics.${topic}`)}
       items={suggestionItems}
       toolbar={topicChips}
      />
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
     <Card variant="subtle" padding="md" className="grid gap-1">
      <Typography as="h3" variant="cardTitle">
       {t("suggestions.emptyTitle")}
      </Typography>
      <Typography as="p" variant="bodySmall" tone="secondary">
       {t("suggestions.emptyDescription")}
      </Typography>
     </Card>
    )}
   </div>
  </Card>
 );
}
