import { useSelector } from "@tanstack/react-store";

import { currentTrack } from "../../model/listening-queue";
import { listeningPlayerStore } from "../../runtime/listening-player-store";

/** The queue and its track that plays or waits; missing while no player belongs on screen. */
export function usePlayingTrack() {
 const queue = useSelector(listeningPlayerStore, (state) => state.queue);
 const track = queue && currentTrack(queue);
 return queue && track ? { queue, track } : undefined;
}
