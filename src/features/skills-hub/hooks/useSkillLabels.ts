"use client";

import { useTranslations } from "next-intl";

import { formatTrackTime } from "@/features/passive-listening/components/library/listening-time";

import type { SkillPlace } from "../model/skill-places";
import { skillsHubSectionIdSchema, type SkillsHubSectionId } from "../skills-hub-sections";

/** What the hub and Home call a skill, and how they say where the learner stopped in it. */
export function useSkillLabels() {
 const t = useTranslations("SkillsHub");
 const tShell = useTranslations("Shell");

 const skillName = (sectionId: SkillsHubSectionId) =>
  sectionId === skillsHubSectionIdSchema.enum.dailyReading
   ? t("reading.title")
   : tShell(`navigation.items.${sectionId}`);

 const placeLabel = ({ sectionId, sentence, playback, lessonNumber, title }: SkillPlace) => {
  if (sentence) return t("continue.sentence", sentence);
  if (playback) {
   return `${formatTrackTime(playback.positionSec)} / ${formatTrackTime(playback.durationSec)}`;
  }
  if (lessonNumber) return t("continue.lesson", { number: lessonNumber });
  if (title && sectionId === skillsHubSectionIdSchema.enum.dictation) {
   return t("continue.dictation");
  }
  if (title && sectionId === skillsHubSectionIdSchema.enum.dailyReading) {
   return t("continue.article");
  }
  return t("continue.reopen");
 };

 const placeTitle = ({ sectionId, title, bookTitle, lessonNumber }: SkillPlace) => {
  if (!title) return skillName(sectionId);
  if (!bookTitle || !lessonNumber) return title;
  return t("continue.track", { book: bookTitle, number: lessonNumber, title });
 };

 return { skillName, placeLabel, placeTitle };
}
