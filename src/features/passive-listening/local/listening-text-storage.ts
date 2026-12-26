import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

const textSettingsSchema = z.strictObject({
 showPinyin: z.boolean(),
 showMeaning: z.boolean(),
});
export type ListeningTextSettings = z.infer<typeof textSettingsSchema>;

/** How this device shows a text, whoever is signed in. */
const textSettingsConfig = {
 key: "hanzihome:listening-text",
 version: 1,
 schema: textSettingsSchema,
 fallback: { showPinyin: false, showMeaning: true },
};

export function readTextSettings() {
 return readVersionedStorage(getBrowserStorage(), textSettingsConfig);
}

export function writeTextSettings(settings: ListeningTextSettings) {
 writeVersionedStorage(getBrowserStorage(), textSettingsConfig, settings);
}
