import { createStore } from "@tanstack/react-store";

type PlayerBarState = {
 /** The mounted page part that brings a player bar of its own; empty when there is none. */
 pagePlayerId: string;
 /** The player that goes on from page to page has sound, or is about to. */
 isAppPlaying: boolean;
 /** That player sounded last, so the bar on a phone is its bar and not the one of the page. */
 isAppInFront: boolean;
};

/**
 * Which player has the one bar that a phone or a tablet has room for, on a page that brings a
 * player of its own. The bar changes hands when the other player starts, never on a mere pause.
 */
export const playerBarStore = createStore<
 PlayerBarState,
 {
  claim: (pagePlayerId: string) => void;
  release: (pagePlayerId: string) => void;
  appPlays: () => void;
  appPauses: () => void;
  appYields: () => void;
 }
>({ pagePlayerId: "", isAppPlaying: false, isAppInFront: false }, ({ setState }) => {
 const change = (next: Partial<PlayerBarState>) => setState((state) => ({ ...state, ...next }));
 return {
  // A paused playlist does not keep the bar from the player of the page that opens.
  claim: (pagePlayerId) =>
   setState((state) => ({ ...state, pagePlayerId, isAppInFront: state.isAppPlaying })),
  release: (pagePlayerId) =>
   setState((state) =>
    state.pagePlayerId === pagePlayerId ? { ...state, pagePlayerId: "" } : state,
   ),
  appPlays: () => change({ isAppPlaying: true, isAppInFront: true }),
  appPauses: () => change({ isAppPlaying: false }),
  appYields: () => change({ isAppPlaying: false, isAppInFront: false }),
 };
});

export function selectIsAppBarShown({ pagePlayerId, isAppInFront }: PlayerBarState) {
 return pagePlayerId === "" || isAppInFront;
}
