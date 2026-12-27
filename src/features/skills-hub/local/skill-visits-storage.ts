import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

import { skillsHubSectionIdSchema } from "../skills-hub-sections";

const skillVisitSchema = z.strictObject({
 at: z.iso.datetime(),
 /** The page of the section, with the item that was open. */
 href: z.string().startsWith("/"),
});
export type SkillVisit = z.infer<typeof skillVisitSchema>;

const skillVisitsSchema = z.partialRecord(skillsHubSectionIdSchema, skillVisitSchema);
export type SkillVisits = z.infer<typeof skillVisitsSchema>;

const visitsConfig = (userId: string) => ({
 key: `hanzihome:skill-visits:${userId}`,
 version: 1,
 schema: skillVisitsSchema,
 fallback: {},
});

/** When this learner last used each skill in this browser. */
export function readSkillVisits(userId: string): SkillVisits {
 return readVersionedStorage<SkillVisits>(getBrowserStorage(), visitsConfig(userId));
}

export function writeSkillVisits(userId: string, visits: SkillVisits) {
 writeVersionedStorage<SkillVisits>(getBrowserStorage(), visitsConfig(userId), visits);
}
