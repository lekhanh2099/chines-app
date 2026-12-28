"use client";

import { useEffect, useState } from "react";

import { useClientSession } from "@/components/providers/QueryProvider";
import { useWordEdits } from "@/features/hanzihome/hooks/useLearningState";
import { startLate } from "@/lib/start-late";

import type { ListeningPlayer } from "./listening-player";

/**
 * Brings back what the signed-in learner was listening to, on every page, and ends the sound when
 * they sign out. The player itself is a separate download.
 */
export function ListeningPlayerAgent() {
 const { userId } = useClientSession();
 const wordEdits = useWordEdits();
 const [player, setPlayer] = useState<ListeningPlayer>();

 useEffect(() => {
  if (!userId) return;
  let shutDown = () => {};
  const endStart = startLate(async (signal) => {
   const { listeningPlayer } = await import("./listening-player");
   if (signal.aborted) return;
   listeningPlayer.open(userId);
   setPlayer(listeningPlayer);
   shutDown = listeningPlayer.shutDown;
  });
  return () => {
   endStart();
   shutDown();
  };
 }, [userId]);

 // The lock screen names the words as well, so the player itself has to know what was edited.
 useEffect(() => player?.editWords(wordEdits), [player, wordEdits]);

 return null;
}
