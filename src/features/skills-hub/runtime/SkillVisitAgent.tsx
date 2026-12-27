"use client";

import { useSelector } from "@tanstack/react-store";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { useClientSession } from "@/components/providers/QueryProvider";
import { PASSIVE_LISTENING_PATH } from "@/features/passive-listening/model/listening-lists";
import {
 listeningPlayerStore,
 listeningStatusSchema,
} from "@/features/passive-listening/runtime/listening-player-store";
import { usePathname } from "@/i18n/navigation";

import { findSkillsHubSection, skillsHubSectionIdSchema } from "../skills-hub-sections";
import {
 closeSkillVisits,
 openSkillVisits,
 recordSkillVisit,
 skillVisitHref,
} from "./skill-visits-store";

/** Remembers when each skill was last used, for "Tiếp tục" on Home and in the skills hub. */
export function SkillVisitAgent() {
 const { userId } = useClientSession();
 const pathname = usePathname();
 const search = useSearchParams().toString();
 const isListening = useSelector(
  listeningPlayerStore,
  (state) => state.status === listeningStatusSchema.enum.playing,
 );

 useEffect(() => {
  if (!userId) return;
  openSkillVisits(userId);
  return closeSkillVisits;
 }, [userId]);

 useEffect(() => {
  const section = findSkillsHubSection(pathname);
  if (!userId || !section) return;
  recordSkillVisit(userId, section.id, skillVisitHref(section, pathname, search));
 }, [pathname, search, userId]);

 // The player goes on across pages: both the start and the end of a playback are a visit.
 useEffect(() => {
  if (!userId || !isListening) return;
  const record = () =>
   recordSkillVisit(userId, skillsHubSectionIdSchema.enum.passiveListening, PASSIVE_LISTENING_PATH);
  record();
  return record;
 }, [isListening, userId]);

 return null;
}
