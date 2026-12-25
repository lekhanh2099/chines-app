import type { ComponentProps } from "react";
import {
 AudioLines,
 ClipboardCheck,
 FileCode2,
 Headphones,
 Keyboard,
 ListMusic,
 MessageCircle,
 Mic,
 Newspaper,
 type LucideIcon,
} from "lucide-react";
import { z } from "zod";

import type { IconTile } from "@/components/ui/display/icon-tile";
import { PASSIVE_LISTENING_PATH } from "@/features/passive-listening/model/listening-lists";

export const skillsHubSectionIdSchema = z.enum([
 "shadowing",
 "passiveListening",
 "listeningQ3",
 "speakingDrills",
 "conversation",
 "dailyReading",
 "dictation",
 "examHub",
 "htmlArtifacts",
]);

export type SkillsHubSectionId = z.infer<typeof skillsHubSectionIdSchema>;

export type SkillsHubSectionConfig = {
 id: SkillsHubSectionId;
 href: string;
 icon: LucideIcon;
 tone: NonNullable<ComponentProps<typeof IconTile>["tone"]>;
 /** Shown only to accounts with the HanziHome content capability. */
 requiresContentCapability: boolean;
};

export const skillsHubSections = [
 {
  id: "shadowing",
  href: "/shadowing",
  icon: AudioLines,
  tone: "accent",
  requiresContentCapability: false,
 },
 {
  id: "passiveListening",
  href: PASSIVE_LISTENING_PATH,
  icon: ListMusic,
  tone: "accent",
  requiresContentCapability: false,
 },
 {
  id: "listeningQ3",
  href: "/skills/nghe-han-ngu-3",
  icon: Headphones,
  tone: "info",
  requiresContentCapability: false,
 },
 {
  id: "speakingDrills",
  href: "/speaking-drills",
  icon: Mic,
  tone: "info",
  requiresContentCapability: false,
 },
 {
  id: "conversation",
  href: "/conversation",
  icon: MessageCircle,
  tone: "success",
  requiresContentCapability: false,
 },
 {
  id: "dailyReading",
  href: "/daily-reading",
  icon: Newspaper,
  tone: "warning",
  requiresContentCapability: false,
 },
 {
  id: "dictation",
  href: "/dictation",
  icon: Keyboard,
  tone: "neutral",
  requiresContentCapability: false,
 },
 {
  id: "examHub",
  href: "/exam-hub",
  icon: ClipboardCheck,
  tone: "accent",
  requiresContentCapability: false,
 },
 {
  id: "htmlArtifacts",
  href: "/html-artifacts",
  icon: FileCode2,
  tone: "accent",
  requiresContentCapability: true,
 },
] satisfies readonly SkillsHubSectionConfig[];

/** The sections an account may open: the HTML files need the content capability. */
export function getVisibleSkillsHubSections(canManageContent: boolean) {
 return skillsHubSections.filter(
  (section) => canManageContent || !section.requiresContentCapability,
 );
}
