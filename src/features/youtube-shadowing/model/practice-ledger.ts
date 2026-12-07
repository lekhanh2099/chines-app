import { z } from "zod";

import { echoRatingSchema, type EchoRating } from "./echo-practice";
import { youtubeVideoIdSchema } from "./youtube-transcript.schemas";

const MAX_PRACTICE_SESSIONS = 60;
const MAX_PRACTICE_DATES = 400;
const MAX_RATED_SENTENCES = 2000;

const practiceSessionSchema = z.strictObject({
 videoId: youtubeVideoIdSchema,
 sentenceCount: z.number().int().nonnegative(),
 /** Self-rating per sentence, keyed by the sentence's position in the script. */
 ratings: z.record(z.string().regex(/^\d{1,4}$/), echoRatingSchema),
 updatedAt: z.iso.datetime({ offset: true }),
});

/** Self-ratings per video and the days the learner practised, kept across visits. */
export const practiceLedgerSchema = z.strictObject({
 sessions: z.array(practiceSessionSchema).max(MAX_PRACTICE_SESSIONS),
 /** Calendar days, newest first, on which at least one sentence was rated. */
 practiceDates: z.array(z.iso.date()).max(MAX_PRACTICE_DATES),
});

export type PracticeSession = z.output<typeof practiceSessionSchema>;
export type PracticeLedger = z.output<typeof practiceLedgerSchema>;

export const emptyPracticeLedger: PracticeLedger = { sessions: [], practiceDates: [] };

type PracticeRatingInput = {
 videoId: string;
 sentenceCount: number;
 sentenceIndex: number;
 rating: EchoRating;
 /** Calendar day the rating counts toward, in the learner's time zone. */
 dateKey: string;
 ratedAt: string;
};

export function findPracticeSession(ledger: PracticeLedger, videoId: string) {
 return ledger.sessions.find((session) => session.videoId === videoId);
}

/**
 * Records one rating; the touched session moves to the front and old sessions fall off the end.
 * A script whose sentence count changed (for example a pasted script replacing captions)
 * starts over, because positions no longer name the same sentences.
 */
export function applyPracticeRating(
 ledger: PracticeLedger,
 input: PracticeRatingInput,
): PracticeLedger {
 if (input.sentenceIndex < 0 || input.sentenceIndex >= MAX_RATED_SENTENCES) return ledger;
 const existing = findPracticeSession(ledger, input.videoId);
 const kept = existing?.sentenceCount === input.sentenceCount ? existing.ratings : {};
 const session: PracticeSession = {
  videoId: input.videoId,
  sentenceCount: input.sentenceCount,
  ratings: { ...kept, [String(input.sentenceIndex)]: input.rating },
  updatedAt: input.ratedAt,
 };
 const sessions = [
  session,
  ...ledger.sessions.filter((candidate) => candidate.videoId !== input.videoId),
 ].slice(0, MAX_PRACTICE_SESSIONS);
 const practiceDates = ledger.practiceDates.includes(input.dateKey)
  ? ledger.practiceDates
  : [input.dateKey, ...ledger.practiceDates]
     .toSorted((left, right) => right.localeCompare(left))
     .slice(0, MAX_PRACTICE_DATES);
 return { sessions, practiceDates };
}
