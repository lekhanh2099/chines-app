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

export const skillGroupIdSchema = z.enum(["listening", "speaking", "readingAndExams"]);

export type SkillsHubSectionConfig = {
 id: SkillsHubSectionId;
 /** Where the hub and Home list it. */
 group: z.infer<typeof skillGroupIdSchema>;
 href: string;
 /** The parts of its address that say which item is open. */
 itemParams: readonly string[];
 icon: LucideIcon;
 tone: NonNullable<ComponentProps<typeof IconTile>["tone"]>;
 /** Shown only to accounts with the HanziHome content capability. */
 requiresContentCapability: boolean;
};

export const skillsHubSections = [
 {
  id: "shadowing",
  group: "speaking",
  href: "/shadowing",
  itemParams: [],
  icon: AudioLines,
  tone: "accent",
  requiresContentCapability: false,
 },
 {
  id: "passiveListening",
  group: "listening",
  href: PASSIVE_LISTENING_PATH,
  itemParams: [],
  icon: ListMusic,
  tone: "accent",
  requiresContentCapability: false,
 },
 {
  id: "listeningQ3",
  group: "listening",
  href: "/skills/nghe-han-ngu-3",
  itemParams: [],
  icon: Headphones,
  tone: "info",
  requiresContentCapability: false,
 },
 {
  id: "speakingDrills",
  group: "speaking",
  href: "/speaking-drills",
  itemParams: ["topic"],
  icon: Mic,
  tone: "info",
  requiresContentCapability: false,
 },
 {
  id: "conversation",
  group: "speaking",
  href: "/conversation",
  itemParams: [],
  icon: MessageCircle,
  tone: "success",
  requiresContentCapability: false,
 },
 {
  id: "dailyReading",
  group: "readingAndExams",
  href: "/daily-reading",
  itemParams: ["document", "tab", "generated"],
  icon: Newspaper,
  tone: "warning",
  requiresContentCapability: false,
 },
 {
  id: "dictation",
  group: "listening",
  href: "/dictation",
  itemParams: [],
  icon: Keyboard,
  tone: "neutral",
  requiresContentCapability: false,
 },
 {
  id: "examHub",
  group: "readingAndExams",
  href: "/exam-hub",
  itemParams: [],
  icon: ClipboardCheck,
  tone: "accent",
  requiresContentCapability: false,
 },
 {
  id: "htmlArtifacts",
  group: "readingAndExams",
  href: "/html-artifacts",
  itemParams: ["artifactId"],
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

/** The section that a page belongs to, if it is one of the skills. */
export function findSkillsHubSection(pathname: string) {
 return skillsHubSections.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`));
}
