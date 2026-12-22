/** The dialog shell is part of the root layout, outside the tree that an account change replaces. */
export const accountTransitionId = "zhuo-account-transition";

const artworkUrl = "/zhuo-account.svg";
const artworkWaitMs = 1_500;

let artworkRequest: Promise<void> | null = null;

async function loadArtwork() {
 const response = await fetch(artworkUrl);
 if (!response.ok) throw new Error(`Account artwork returned ${response.status}`);
 const artwork = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
 document
  .querySelector(`#${accountTransitionId} [data-account-artwork]`)
  ?.replaceChildren(document.importNode(artwork.documentElement, true));
}

/**
 * The artwork is 150 KB and only signing in or out shows it, so it is fetched then instead of being
 * part of every page. It has to be inline SVG for the theme colours to reach it. A failed request
 * is forgotten so the next attempt can retry.
 */
export function preloadAccountTransition() {
 artworkRequest ??= loadArtwork().catch(() => {
  artworkRequest = null;
 });
 return artworkRequest;
}

export function isAccountTransitionOpen() {
 return document.querySelector(`#${accountTransitionId}[open]`) !== null;
}

/** Covers the page while the account changes. Returns null when the learner prefers less motion. */
export function openAccountTransition() {
 const dialog = document.querySelector<HTMLDialogElement>(`#${accountTransitionId}`);
 if (!dialog || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
 void preloadAccountTransition();
 dialog.showModal();
 return dialog;
}

/** Lets the artwork finish drawing. A slow or missing file never holds the learner back. */
export async function finishAccountTransition(dialog: HTMLDialogElement) {
 await Promise.race([
  preloadAccountTransition(),
  new Promise((resolve) => setTimeout(resolve, artworkWaitMs)),
 ]);
 await Promise.allSettled(
  dialog.getAnimations({ subtree: true }).map((animation) => animation.finished),
 );
}
