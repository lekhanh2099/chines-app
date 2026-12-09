"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { formatDurationSeconds } from "@/features/youtube-shadowing/model/time-format";
import {
 HOST_COMPETITION_VIDEOS,
 hostCompetitionStageSchema,
 hostCompetitionVideosForStage,
 type HostCompetitionStage,
} from "@/features/youtube-shadowing/model/video-collections";
import type { ShadowingProgress } from "@/features/youtube-shadowing/model/youtube-transcript.schemas";
import { Link } from "@/i18n/navigation";

import { VideoThumbnail } from "./VideoThumbnail";

/** The CCTV host competition as a fixed practice set, one round at a time. */
export function SkillsHubHostCompetition({ practiced }: { practiced: ShadowingProgress[] }) {
 const t = useTranslations("SkillsHub.video.hostCompetition");
 const [stage, setStage] = useState<HostCompetitionStage>(
  hostCompetitionStageSchema.enum.selfIntroduction,
 );
 const progressByVideoId = new Map(practiced.map((progress) => [progress.videoId, progress]));
 const startedCount = HOST_COMPETITION_VIDEOS.filter((video) =>
  progressByVideoId.has(video.videoId),
 ).length;

 return (
  <section aria-label={t("title")} className="flex min-w-0 flex-col gap-3 xl:min-h-0 xl:flex-1">
   <div className="grid min-w-0 gap-1">
    <HanziText as="h3" size="medium" wrapping="breakWords">
     {t("title")}
    </HanziText>
    <Typography as="p" variant="bodySmall" tone="secondary">
     {t("description", { total: HOST_COMPETITION_VIDEOS.length, started: startedCount })}
    </Typography>
   </div>

   <div
    role="group"
    aria-label={t("stagesAria")}
    className="flex min-w-0 gap-2 overflow-x-auto pb-1 scrollbar-soft sm:flex-wrap sm:overflow-visible sm:pb-0"
   >
    {hostCompetitionStageSchema.options.map((option) => (
     <Chip key={option} size="sm" pressed={option === stage} onClick={() => setStage(option)}>
      {t(`stages.${option}`, { count: hostCompetitionVideosForStage(option).length })}
     </Chip>
    ))}
   </div>

   <ul className="grid max-h-[26rem] min-w-0 content-start gap-3 overflow-y-auto overscroll-contain p-0.5 scrollbar-soft sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 xl:max-h-none xl:min-h-0 xl:flex-1">
    {hostCompetitionVideosForStage(stage).map((video) => {
     const progress = progressByVideoId.get(video.videoId);
     const duration = formatDurationSeconds(video.durationSeconds);
     return (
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
          <Typography as="span" variant="caption" tone={progress ? "accent" : "muted"}>
           {progress && progress.segments.length > 0
            ? t("metaStarted", {
               duration,
               current: Math.min(progress.sentenceIndex, progress.segments.length),
               total: progress.segments.length,
              })
            : progress
              ? t("metaOpened", { duration })
              : t("meta", { duration })}
          </Typography>
         </span>
        </Link>
       </Card>
      </li>
     );
    })}
   </ul>
  </section>
 );
}
