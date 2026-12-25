import { z } from "zod";

/** What a recording is. The names stand in `PassiveListening.kinds`. */
export const listeningTrackKindSchema = z.enum(["text", "reading", "extra", "exercise"]);
export type ListeningTrackKind = z.infer<typeof listeningTrackKindSchema>;

/** One Chinese character on a coloured tile; the colours are named like the tones of `IconTile`. */
export const listeningCoverSchema = z.strictObject({
 glyph: z.string().min(1),
 tone: z.enum(["accent", "warning", "info", "success", "neutral"]),
});
export type ListeningCover = z.infer<typeof listeningCoverSchema>;

/** One recording with everything a player shows, so that a player never needs the catalogue. */
export const listeningTrackSchema = z.strictObject({
 /** Never changes: playlists on every device refer to it. */
 id: z.string().min(1),
 src: z.string().min(1),
 title: z.string().min(1),
 kind: listeningTrackKindSchema,
 bookId: z.string().min(1),
 bookTitle: z.string().min(1),
 lessonNumber: z.number().int().positive(),
 durationSec: z.number().positive(),
 cover: listeningCoverSchema,
 /** The page that shows the text of the recording. */
 href: z.string().startsWith("/"),
});
export type ListeningTrack = z.infer<typeof listeningTrackSchema>;

/** A source of recordings, such as a textbook, in the order of its lessons. */
export type ListeningBook = {
 id: string;
 title: string;
 cover: ListeningCover;
 tracks: readonly ListeningTrack[];
};
