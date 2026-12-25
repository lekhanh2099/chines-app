import { z } from "zod";

export const MAX_PLAYLIST_NAME_LENGTH = 80;

/** A playlist that the learner put together. */
export const listeningPlaylistSchema = z.strictObject({
 id: z.string().min(1),
 name: z.string().min(1).max(MAX_PLAYLIST_NAME_LENGTH),
 /** In the order they play. A track that the app no longer has stays here and is not shown. */
 trackIds: z.array(z.string().min(1)),
 createdAt: z.number().int().nonnegative(),
 updatedAt: z.number().int().nonnegative(),
 /** A deleted playlist stays as an empty entry, so that another device does not bring it back. */
 deleted: z.boolean(),
});
export type ListeningPlaylist = z.infer<typeof listeningPlaylistSchema>;
