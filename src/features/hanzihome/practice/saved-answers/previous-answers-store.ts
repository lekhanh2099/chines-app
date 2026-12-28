import { createStore } from "@tanstack/react-store";
import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

const storageConfig = {
 key: "chines-app:show-previous-answers",
 version: 1,
 schema: z.boolean(),
 fallback: true,
};

type PreviousAnswersState = {
 /** Whether practice opens with the learner's earlier answers; a preference of this device. */
 isShown: boolean;
 /** Grows with every change of the preference: work checked in an earlier round no longer counts. */
 round: number;
};

export const previousAnswersStore = createStore<
 PreviousAnswersState,
 { setShown: (isShown: boolean) => void; hydrate: () => void }
>({ isShown: storageConfig.fallback, round: 0 }, ({ setState, get }) => {
 const change = (isShown: boolean) => {
  if (isShown !== get().isShown) setState(({ round }) => ({ isShown, round: round + 1 }));
 };
 return {
  setShown: (isShown) => {
   writeVersionedStorage(getBrowserStorage(), storageConfig, isShown);
   change(isShown);
  },
  hydrate: () => change(readVersionedStorage(getBrowserStorage(), storageConfig)),
 };
});
