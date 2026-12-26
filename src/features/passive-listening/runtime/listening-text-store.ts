import { createStore } from "@tanstack/react-store";

import {
 readTextSettings,
 writeTextSettings,
 type ListeningTextSettings,
} from "../local/listening-text-storage";

/** What the text of a track shows besides its hanzi, the same on every surface. */
export const listeningTextStore = createStore<
 ListeningTextSettings,
 { toggle: (setting: keyof ListeningTextSettings) => void }
>(readTextSettings(), ({ setState, get }) => ({
 toggle: (setting) => {
  setState((settings) => ({ ...settings, [setting]: !settings[setting] }));
  writeTextSettings(get());
 },
}));
