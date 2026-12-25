"use client";

import { useSelector } from "@tanstack/react-store";
import dynamic from "next/dynamic";

import { useDesktopLayout } from "@/hooks/useDesktopLayout";
import { usePathname } from "@/i18n/navigation";
import { appShellStore } from "@/stores/shell/app-shell-store";
import { readingFocusStore, selectReadingFocusActive } from "@/stores/shell/reading-focus-store";

import { PASSIVE_LISTENING_PATH } from "../model/listening-lists";
import { listeningPlayerStore } from "../runtime/listening-player-store";

// Every page has these slots, but only a learner with a playlist on needs what goes into them.
const ListeningSidebarCard = dynamic(
 () => import("./player/ListeningSidebarCard").then((module) => module.ListeningSidebarCard),
 { ssr: false },
);
const ListeningPhoneStrip = dynamic(
 () => import("./player/ListeningPhoneStrip").then((module) => module.ListeningPhoneStrip),
 { ssr: false },
);

function useHasQueue() {
 return useSelector(listeningPlayerStore, (state) => state.queue !== undefined);
}

/** What is playing, at the bottom of the app's sidebar on every page but the listening page. */
export function ListeningSidebarSlot() {
 const hasQueue = useHasQueue();
 const isDesktop = useDesktopLayout();
 const isListeningPage = usePathname() === PASSIVE_LISTENING_PATH;
 return hasQueue && isDesktop && !isListeningPage ? <ListeningSidebarCard /> : null;
}

/**
 * What is playing, above the bottom navigation of a phone or a tablet, on every page. It leaves the
 * screen together with that navigation.
 */
export function ListeningPhoneSlot() {
 const hasQueue = useHasQueue();
 const isDesktop = useDesktopLayout();
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const isReadingFocused = useSelector(readingFocusStore, selectReadingFocusActive);
 return hasQueue && !isDesktop && !isContentFullscreen && !isReadingFocused ? (
  <ListeningPhoneStrip />
 ) : null;
}
