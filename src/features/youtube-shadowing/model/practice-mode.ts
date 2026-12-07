import { z } from "zod";

/**
 * `echo` plays one sentence, then records the learner repeating it.
 * `shadowing` records while the video plays, so the learner speaks along with it.
 */
export const practiceModeSchema = z.enum(["echo", "shadowing", "dictation"]);
export type PracticeMode = z.infer<typeof practiceModeSchema>;

export const DEFAULT_PRACTICE_MODE = practiceModeSchema.enum.echo;

export function parsePracticeMode(raw: string): PracticeMode {
 const parsed = practiceModeSchema.safeParse(raw);
 return parsed.success ? parsed.data : DEFAULT_PRACTICE_MODE;
}
