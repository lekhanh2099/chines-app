import type { ListeningCover, ListeningTrack } from "../model/listening-track.schemas";
import type { SpokenWord } from "./vocab-recording";

const COVER_SIZE = 512;
const APP_ICON = "/icon/512.png";

/** The colours of `ListeningCoverTile`. */
const toneVariables: Record<ListeningCover["tone"], { tile: string; glyph: string }> = {
 accent: { tile: "--color-accent-subtle", glyph: "--color-accent-text" },
 warning: { tile: "--color-warning-subtle", glyph: "--color-warning-text" },
 info: { tile: "--color-info-subtle", glyph: "--color-info-text" },
 success: { tile: "--color-success-subtle", glyph: "--color-success-text" },
 neutral: { tile: "--color-surface-muted", glyph: "--color-text-secondary" },
};

/** No jump keys: beside them, a phone has no room left for the previous and the next track. */
const mediaKeys: readonly MediaSessionAction[] = [
 "play",
 "pause",
 "previoustrack",
 "nexttrack",
 "seekto",
 "stop",
];
type MediaKeyHandlers = Partial<Record<MediaSessionAction, MediaSessionActionHandler>>;

/** Empty while the media keys belong to something else. */
let shownTrackId = "";

function setHandlers(handlers: MediaKeyHandlers) {
 for (const key of mediaKeys) {
  navigator.mediaSession.setActionHandler(key, handlers[key] ?? null);
 }
}

/** The tile of `ListeningCoverTile` as a picture, because the lock screen cannot show HTML. */
async function drawCover({ glyph, tone }: ListeningCover) {
 const style = getComputedStyle(document.documentElement);
 const font = `${COVER_SIZE * 0.66}px ${style.getPropertyValue("--font-hanzi")}`;
 await document.fonts.load(font, glyph);
 const canvas = document.createElement("canvas");
 canvas.width = COVER_SIZE;
 canvas.height = COVER_SIZE;
 const context = canvas.getContext("2d");
 if (!context) return APP_ICON;
 context.fillStyle = style.getPropertyValue(toneVariables[tone].tile);
 context.fillRect(0, 0, COVER_SIZE, COVER_SIZE);
 context.fillStyle = style.getPropertyValue(toneVariables[tone].glyph);
 context.font = font;
 context.textAlign = "center";
 context.textBaseline = "middle";
 context.fillText(glyph, COVER_SIZE / 2, COVER_SIZE / 2);
 return canvas.toDataURL("image/png");
}

/** What the lock screen names: the word that is being read, or the track. */
function namesOf(track: ListeningTrack, word?: SpokenWord) {
 return word
  ? { title: `${word.hanzi} ${word.pinyin}`, artist: word.meaning }
  : { title: track.title, artist: track.bookTitle };
}

/** Shows the track on the lock screen and gives the media keys to the player. */
export function showListeningMediaSession(
 {
  track,
  word,
  listTitle,
  isPlaying,
  positionSec,
  durationSec,
  rate,
 }: {
  track: ListeningTrack;
  word?: SpokenWord;
  listTitle: string;
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  rate: number;
 },
 handlers: MediaKeyHandlers,
) {
 if (!("mediaSession" in navigator)) return;
 const { mediaSession } = navigator;
 const names = namesOf(track, word);
 if (!shownTrackId) setHandlers(handlers);
 if (shownTrackId !== track.id) {
  shownTrackId = track.id;
  const metadata = new MediaMetadata({ ...names, album: listTitle });
  mediaSession.metadata = metadata;
  void drawCover(track.cover)
   .catch(() => APP_ICON)
   .then((src) => {
    metadata.artwork = [{ src, sizes: `${COVER_SIZE}x${COVER_SIZE}`, type: "image/png" }];
   });
 } else if (mediaSession.metadata) {
  // In the same object, so that the picture stays from word to word.
  mediaSession.metadata.title = names.title;
  mediaSession.metadata.artist = names.artist;
 }
 mediaSession.playbackState = isPlaying ? "playing" : "paused";
 mediaSession.setPositionState({
  duration: durationSec,
  playbackRate: rate,
  position: Math.min(positionSec, durationSec),
 });
}

/** Gives the media keys back, for a sound that follows from somewhere else. */
export function closeListeningMediaSession() {
 if (!shownTrackId) return;
 shownTrackId = "";
 setHandlers({});
 navigator.mediaSession.metadata = null;
 navigator.mediaSession.playbackState = "none";
 navigator.mediaSession.setPositionState();
}
