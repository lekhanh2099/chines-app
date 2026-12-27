import type { DailyReading } from "@/features/daily-reading/model/daily-reading.schemas";
import type { DictationRecentSource } from "@/features/dictation/studio-dictation-source-utils";
import {
 buildTextbookHref,
 lessonDisplayTitle,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookBookSummary } from "@/features/hanzihome/static-json/textbook-catalog";
import type { UserLearningState } from "@/features/hanzihome/types";
import {
 currentTrack,
 type ListeningQueue,
} from "@/features/passive-listening/model/listening-queue";
import type { ShadowingProgress } from "@/features/youtube-shadowing/model/youtube-transcript.schemas";

import type { SkillVisits } from "../local/skill-visits-storage";
import { skillsHubSections, type SkillsHubSectionId } from "../skills-hub-sections";

/** Where the learner stopped in one skill. */
export type SkillPlace = {
 sectionId: SkillsHubSectionId;
 href: string;
 /** ISO time of the last use. Missing for progress from before visits were recorded. */
 at?: string;
 /** The video, recording, lesson or article. Missing where a skill does not say. */
 title?: string;
 sentence?: { current: number; total: number };
 playback?: { positionSec: number; durationSec: number };
 /** The textbook and lesson the title belongs to. */
 bookTitle?: string;
 lessonNumber?: number;
};

export type SkillProgressSources = {
 visits: SkillVisits;
 shadowing?: ShadowingProgress;
 listening?: { queue?: ListeningQueue; positionSec: number };
 dictation?: DictationRecentSource;
 /** The listening textbook of the hub; its lesson is remembered with the other textbooks. */
 listeningBook?: TextbookBookSummary;
 settings: UserLearningState["settings"];
 readings: readonly DailyReading[];
};

type PlaceDetails = Omit<SkillPlace, "sectionId" | "href"> & { href?: string };

function later(left?: string, right?: string) {
 if (!left || !right) return left ?? right;
 return Date.parse(left) > Date.parse(right) ? left : right;
}

function shadowingPlace({ shadowing }: SkillProgressSources): PlaceDetails {
 if (!shadowing) return {};
 const { videoId, mode, title, segments, sentenceIndex, savedAt } = shadowing;
 return {
  href: `/shadowing?${new URLSearchParams({ v: videoId, mode })}`,
  at: savedAt,
  title: title || undefined,
  sentence:
   segments.length > 0
    ? { current: Math.min(sentenceIndex + 1, segments.length), total: segments.length }
    : undefined,
 };
}

function listeningPlace({ listening }: SkillProgressSources): PlaceDetails {
 const track = listening?.queue && currentTrack(listening.queue);
 if (!listening || !track) return {};
 return {
  title: track.title,
  bookTitle: track.bookTitle,
  lessonNumber: track.lessonNumber,
  playback: { positionSec: listening.positionSec, durationSec: track.durationSec },
 };
}

function dictationPlace({ dictation }: SkillProgressSources): PlaceDetails {
 if (!dictation) return {};
 const { title, documentId, readerDocumentId, clipId } = dictation;
 const query = new URLSearchParams({ resume: "1" });
 for (const [name, id] of Object.entries({ documentId, readerDocumentId, clipId })) {
  if (id) query.set(name, id);
 }
 return { href: `/dictation?${query}`, title };
}

function listeningBookPlace({ listeningBook, settings }: SkillProgressSources): PlaceDetails {
 if (!listeningBook) return {};
 const key = `static:${listeningBook.id}`;
 const resume = settings.bookResume?.[key];
 const lesson = listeningBook.lessons.find(({ id }) => id === resume?.lessonId);
 if (!lesson) return {};
 return {
  href: buildTextbookHref(listeningBook.key, lesson.number, resume?.module ?? "all"),
  at: settings.bookLastStudiedAt?.[key],
  title: lessonDisplayTitle(lesson.title),
  lessonNumber: lesson.number,
 };
}

function dailyReadingPlace({ visits, readings }: SkillProgressSources): PlaceDetails {
 const query = visits.dailyReading?.href.split("?")[1];
 const readingId = new URLSearchParams(query).get("generated");
 return { title: readings.find(({ id }) => id === readingId)?.article.titleZh };
}

function placeDetails(sectionId: SkillsHubSectionId, sources: SkillProgressSources): PlaceDetails {
 switch (sectionId) {
  case "shadowing":
   return shadowingPlace(sources);
  case "passiveListening":
   return listeningPlace(sources);
  case "dictation":
   return dictationPlace(sources);
  case "listeningQ3":
   return listeningBookPlace(sources);
  case "dailyReading":
   return dailyReadingPlace(sources);
  default:
   return {};
 }
}

/** The latest place in each skill that was used, the most recent first. */
export function buildSkillPlaces(sources: SkillProgressSources): SkillPlace[] {
 return skillsHubSections
  .flatMap((section): SkillPlace[] => {
   const visit = sources.visits[section.id];
   const details = placeDetails(section.id, sources);
   if (!visit && !details.title && !details.href) return [];
   return [
    {
     ...details,
     sectionId: section.id,
     href: details.href ?? visit?.href ?? section.href,
     at: later(visit?.at, details.at),
    },
   ];
  })
  .toSorted((left, right) => Date.parse(right.at ?? "1970") - Date.parse(left.at ?? "1970"));
}
