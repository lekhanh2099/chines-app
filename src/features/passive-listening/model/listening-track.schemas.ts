import { z } from "zod";

/** What a track is: one of the recordings, or the words of a lesson. The names stand in `PassiveListening.kinds`. */
export const listeningTrackKindSchema = z.enum(["text", "reading", "extra", "exercise", "vocab"]);
export type ListeningTrackKind = z.infer<typeof listeningTrackKindSchema>;

/** One Chinese character on a coloured tile; the colours are named like the tones of `IconTile`. */
export const listeningCoverSchema = z.strictObject({
 glyph: z.string().min(1),
 tone: z.enum(["accent", "warning", "info", "success", "neutral"]),
});
export type ListeningCover = z.infer<typeof listeningCoverSchema>;

/** One track with everything a player shows, so that a player never needs the catalogue. */
export const listeningTrackSchema = z.strictObject({
 /** Never changes: playlists on every device refer to it. */
 id: z.string().min(1),
 /** The recording. For `vocab`, the lesson with the words that `vocab-recording.ts` has read out. */
 src: z.string().min(1),
 title: z.string().min(1),
 kind: listeningTrackKindSchema,
 bookId: z.string().min(1),
 bookTitle: z.string().min(1),
 lessonNumber: z.number().int().positive(),
 /** Only for a part of a recording. Positions in the player are relative to this point. */
 startSec: z.number().nonnegative().optional(),
 /** For `vocab` an estimate: the player knows the length once the words are read out. */
 durationSec: z.number().positive(),
 /** Only for `vocab`. */
 wordCount: z.number().int().positive().optional(),
 cover: listeningCoverSchema,
 /** The page that shows the text or the words. */
 href: z.string().startsWith("/"),
});
export type ListeningTrack = z.infer<typeof listeningTrackSchema>;

export const listeningBookKindSchema = z.enum(["book", "vocab"]);

/** A source of tracks in the order of its lessons: the recordings of a textbook, or its words. */
export type ListeningBook = {
 id: string;
 kind: z.infer<typeof listeningBookKindSchema>;
 title: string;
 /** Stands in for `title` below a heading that already says what kind of book it is. */
 shortTitle?: string;
 cover: ListeningCover;
 tracks: readonly ListeningTrack[];
 /** The lessons behind the tracks, by the id under which a learner marks a lesson. */
 lessons: readonly { id: string; trackIds: readonly string[] }[];
};
