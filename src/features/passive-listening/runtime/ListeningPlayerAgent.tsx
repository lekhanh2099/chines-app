"use client";

import { useEffect } from "react";

import { useClientSession } from "@/components/providers/QueryProvider";
import { startLate } from "@/lib/start-late";

/**
 * Brings back what the signed-in learner was listening to, on every page, and ends the sound when
 * they sign out. The player itself is a separate download.
 */
export function ListeningPlayerAgent() {
 const { userId } = useClientSession();

 useEffect(() => {
  if (!userId) return;
  let shutDown = () => {};
  const endStart = startLate(async (signal) => {
   const { listeningPlayer } = await import("./listening-player");
   if (signal.aborted) return;
   listeningPlayer.open(userId);
   shutDown = listeningPlayer.shutDown;
  });
  return () => {
   endStart();
   shutDown();
  };
 }, [userId]);

 return null;
}
