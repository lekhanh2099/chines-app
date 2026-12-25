import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

import {
 listeningQueueSchema,
 listeningRepeatSchema,
 type ListeningQueue,
} from "../model/listening-queue";
import { initialListeningPlayerState, LISTENING_RATES } from "../runtime/listening-player-store";

const queueSchema = z.strictObject({ queue: listeningQueueSchema.optional() });

const queueConfig = (userId: string) => ({
 key: `hanzihome:listening-queue:${userId}`,
 version: 1,
 schema: queueSchema,
 fallback: {},
});

const positionSchema = z.strictObject({
 trackId: z.string(),
 positionSec: z.number().nonnegative(),
});

/** Apart from the queue, because it is written every few seconds and the queue can be long. */
const positionConfig = (userId: string) => ({
 key: `hanzihome:listening-position:${userId}`,
 version: 1,
 schema: positionSchema,
 fallback: { trackId: "", positionSec: 0 },
});

const preferencesSchema = z.strictObject({
 rate: z.number().refine((rate) => LISTENING_RATES.includes(rate)),
 repeat: listeningRepeatSchema,
 shuffle: z.boolean(),
});
type ListeningPreferences = z.infer<typeof preferencesSchema>;

const preferencesConfig = (userId: string) => ({
 key: `hanzihome:listening-preferences:${userId}`,
 version: 1,
 schema: preferencesSchema,
 fallback: {
  rate: initialListeningPlayerState.rate,
  repeat: initialListeningPlayerState.repeat,
  shuffle: initialListeningPlayerState.shuffle,
 },
});

/** What this learner listened to last in this browser, and how far. */
export function readListeningSession(userId: string) {
 const storage = getBrowserStorage();
 const { queue } = readVersionedStorage<z.infer<typeof queueSchema>>(storage, queueConfig(userId));
 const { trackId, positionSec } = readVersionedStorage(storage, positionConfig(userId));
 return { queue, positionSec: trackId === queue?.currentId ? positionSec : 0 };
}

/** Without a queue, the stored one is forgotten. */
export function writeListeningQueue(userId: string, queue?: ListeningQueue) {
 writeVersionedStorage(getBrowserStorage(), queueConfig(userId), { queue });
}

export function writeListeningPosition(userId: string, position: z.infer<typeof positionSchema>) {
 writeVersionedStorage(getBrowserStorage(), positionConfig(userId), position);
}

export function readListeningPreferences(userId: string) {
 return readVersionedStorage(getBrowserStorage(), preferencesConfig(userId));
}

export function writeListeningPreferences(userId: string, preferences: ListeningPreferences) {
 writeVersionedStorage(getBrowserStorage(), preferencesConfig(userId), preferences);
}
