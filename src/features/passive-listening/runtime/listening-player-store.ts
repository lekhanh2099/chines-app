import { createStore } from "@tanstack/react-store";
import { z } from "zod";

import {
 listeningRepeatSchema,
 type ListeningQueue,
 type ListeningRepeat,
} from "../model/listening-queue";

export const LISTENING_RATES: readonly number[] = [0.75, 1, 1.25, 1.5];
export const SLEEP_MINUTES: readonly number[] = [15, 30, 45, 60];

export const listeningStatusSchema = z.enum(["paused", "loading", "playing"]);
export const listeningSleepSchema = z.enum(["off", "minutes", "trackEnd"]);

export type ListeningPlayerState = {
 /** Missing while nothing was chosen: then no player is on screen. */
 queue?: ListeningQueue;
 /** `loading` is a started recording that has no sound yet. */
 status: z.infer<typeof listeningStatusSchema>;
 positionSec: number;
 durationSec: number;
 /** Not one recording of the queue could be loaded. */
 hasError: boolean;
 rate: number;
 repeat: ListeningRepeat;
 shuffle: boolean;
 sleep: z.infer<typeof listeningSleepSchema>;
 /** Seconds of listening until the sound goes off, for `sleep: "minutes"`. */
 sleepLeftSec: number;
};

export const initialListeningPlayerState: ListeningPlayerState = {
 status: listeningStatusSchema.enum.paused,
 positionSec: 0,
 durationSec: 0,
 hasError: false,
 rate: 1,
 repeat: listeningRepeatSchema.enum.all,
 shuffle: false,
 sleep: listeningSleepSchema.enum.off,
 sleepLeftSec: 0,
};

/**
 * What every player on screen shows. Only `listening-player.ts` writes to it, following the audio
 * element; components read it and call the commands there.
 */
export const listeningPlayerStore = createStore<ListeningPlayerState>(initialListeningPlayerState);
