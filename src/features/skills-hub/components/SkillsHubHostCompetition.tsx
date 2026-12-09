"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/actions/chip";
import { formatDurationSeconds } from "@/features/youtube-shadowing/model/time-format";
import {
 hostCompetitionStageSchema,
 hostCompetitionVideosForStage,
 type HostCompetitionStage,
} from "@/features/youtube-shadowing/model/video-collections";
import type { ShadowingProgress } from "@/features/youtube-shadowing/model/youtube-transcript.schemas";

import { SkillsHubVideoList } from "./SkillsHubVideoList";

/** The CCTV host competition as a fixed practice set, one round at a time. */
export function SkillsHubHostCompetition({ practiced }: { practiced: ShadowingProgress[] }) {
 const t = useTranslations("SkillsHub.video.hostCompetition");
 const [stage, setStage] = useState<HostCompetitionStage>(
  hostCompetitionStageSchema.enum.selfIntroduction,
 );
 const progressByVideoId = new Map(practiced.map((progress) => [progress.videoId, progress]));

 const items = hostCompetitionVideosForStage(stage).map((video) => {
  const progress = progressByVideoId.get(video.videoId);
  const duration = formatDurationSeconds(video.durationSeconds);
  return {
   videoId: video.videoId,
   title: video.title,
   started: progress !== undefined,
   meta:
    progress && progress.segments.length > 0
     ? t("metaStarted", {
        duration,
        current: Math.min(progress.sentenceIndex, progress.segments.length),
        total: progress.segments.length,
       })
     : progress
       ? t("metaOpened", { duration })
       : t("meta", { duration }),
  };
 });

 return (
  <section aria-label={t("title")} className="min-w-0">
   {/* A new round starts again from its first page. */}
   <SkillsHubVideoList
    key={stage}
    label={t(`stages.${stage}`, { count: items.length })}
    items={items}
    toolbar={
     <div role="group" aria-label={t("stagesAria")} className="flex min-w-0 flex-wrap gap-1.5">
      {hostCompetitionStageSchema.options.map((option) => (
       <Chip key={option} size="sm" pressed={option === stage} onClick={() => setStage(option)}>
        {t(`stages.${option}`, { count: hostCompetitionVideosForStage(option).length })}
       </Chip>
      ))}
     </div>
    }
   />
  </section>
 );
}
