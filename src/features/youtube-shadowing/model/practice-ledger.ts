import { z } from "zod";

import { echoRatingSchema, type EchoRating } from "./echo-practice";
import { nextSaveTime } from "./save-time";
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
  updatedAt: existing ? nextSaveTime(existing.updatedAt, input.ratedAt) : input.ratedAt,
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

function newestSessionFirst(left: PracticeSession, right: PracticeSession) {
 const order = Date.parse(right.updatedAt) - Date.parse(left.updatedAt);
 if (order !== 0) return order;
 return left.videoId < right.videoId ? -1 : 1;
}

function isNewerSession(left: PracticeSession, right: PracticeSession) {
 const order = Date.parse(left.updatedAt) - Date.parse(right.updatedAt);
 if (order !== 0) return order > 0;
 return JSON.stringify(left.ratings) > JSON.stringify(right.ratings);
}

/** Joins two copies of one video's ratings; `agreed` is the last common version. */
function mergeSessions(left: PracticeSession, right: PracticeSession, agreed?: PracticeSession) {
 const [newer, older] = isNewerSession(left, right) ? [left, right] : [right, left];
 if (newer.sentenceCount !== older.sentenceCount) {
  // The script changed on one device, so the ratings that belong to the new script stay.
  return agreed?.sentenceCount === newer.sentenceCount ? older : newer;
 }
 const agreedRatings: PracticeSession["ratings"] =
  agreed?.sentenceCount === newer.sentenceCount ? agreed.ratings : {};
 const ratings = { ...older.ratings, ...newer.ratings };
 for (const [sentence, rating] of Object.entries(older.ratings)) {
  // The newer copy still has the common rating, so only the older one rated this sentence again.
  if (newer.ratings[sentence] === agreedRatings[sentence]) ratings[sentence] = rating;
 }
 return { ...newer, ratings };
}

/**
 * Joins two devices' ledgers: every video, sentence and practice day of either copy is kept.
 * `agreed` is the last version both held; it tells which device rated a sentence again. The order
 * of the two copies does not matter.
 */
export function mergePracticeLedgers(
 left: PracticeLedger,
 right: PracticeLedger,
 agreed: PracticeLedger,
): PracticeLedger {
 const joined = left.sessions.map((session) => {
  const other = findPracticeSession(right, session.videoId);
  return other
   ? mergeSessions(session, other, findPracticeSession(agreed, session.videoId))
   : session;
 });
 const added = right.sessions.filter((session) => !findPracticeSession(left, session.videoId));
 return {
  sessions: [...joined, ...added].toSorted(newestSessionFirst).slice(0, MAX_PRACTICE_SESSIONS),
  practiceDates: [...new Set([...left.practiceDates, ...right.practiceDates])]
   .toSorted((earlier, later) => later.localeCompare(earlier))
   .slice(0, MAX_PRACTICE_DATES),
 };
}
