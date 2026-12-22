/**
 * Side Panel Store: which in-page side panels are shown at mini size.
 *
 * One entry per panel id, persisted together, so each panel remembers its own size.
 * The main navigation keeps its own `sidebar-store`.
 */

import { createStore } from "@tanstack/react-store";
import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

const MiniPanelsSchema = z.record(z.string(), z.boolean());
type SidePanelState = { mini: z.infer<typeof MiniPanelsSchema> };

const storageConfig = {
 key: "side-panels-mini",
 version: 1,
 schema: MiniPanelsSchema,
 fallback: {},
};

export const sidePanelStore = createStore<
 SidePanelState,
 {
  setMini: (panelId: string, mini: boolean) => void;
  hydrate: () => void;
 }
>({ mini: {} }, ({ setState }) => ({
 setMini: (panelId, mini) => {
  const storage = getBrowserStorage();
  const next = { ...readVersionedStorage(storage, storageConfig), [panelId]: mini };
  writeVersionedStorage(storage, storageConfig, next);
  setState(() => ({ mini: next }));
 },
 hydrate: () => {
  setState(() => ({ mini: readVersionedStorage(getBrowserStorage(), storageConfig) }));
 },
}));
