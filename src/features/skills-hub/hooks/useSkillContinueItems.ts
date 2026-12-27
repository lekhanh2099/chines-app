"use client";

import type { ContinueItem } from "../components/ContinueStrip";
import type { SkillPlace } from "../model/skill-places";
import { skillsHubSections } from "../skills-hub-sections";
import { useSkillLabels } from "./useSkillLabels";

function placeProgress({ sentence, playback }: SkillPlace) {
 if (sentence) return sentence.current / sentence.total;
 if (playback) return playback.positionSec / playback.durationSec;
 return undefined;
}

/** The places in the skills as items of a `ContinueStrip`. */
export function useSkillContinueItems(places: readonly SkillPlace[]): ContinueItem[] {
 const { skillName, placeLabel, placeTitle } = useSkillLabels();
 return places.flatMap((place) => {
  const section = skillsHubSections.find(({ id }) => id === place.sectionId);
  if (!section) return [];
  return [
   {
    id: place.sectionId,
    href: place.href,
    source: skillName(place.sectionId),
    icon: section.icon,
    tone: section.tone,
    title: placeTitle(place),
    where: placeLabel(place),
    progress: placeProgress(place),
    at: place.at,
   },
  ];
 });
}
