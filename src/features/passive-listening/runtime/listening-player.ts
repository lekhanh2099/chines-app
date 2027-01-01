import {
 pauseOtherLessonAudio,
 registerLessonAudioStop,
} from "@/features/hanzihome/listening/shared-lesson-audio";
import {
 editPlacedWord,
 type WordEdits,
} from "@/features/hanzihome/vocabulary-index/learner-words";
import { claimAudioFocus, releaseAudioFocus } from "@/lib/audio/audio-focus";
import { playerBarStore } from "@/stores/shell/player-bar-store";

import {
 readListeningPreferences,
 readListeningSession,
 writeListeningPosition,
 writeListeningPreferences,
 writeListeningQueue,
} from "../local/listening-session-storage";
import {
 currentTrack,
 followList,
 isLastInQueue,
 listeningRepeatSchema,
 moveInQueue,
 nextInQueue,
 previousInQueue,
 reorderQueue,
 startQueue,
 type ListeningQueue,
 type ListeningRepeat,
 type PlayableList,
} from "../model/listening-queue";
import { listeningTrackKindSchema, type ListeningTrack } from "../model/listening-track.schemas";
import { closeListeningMediaSession, showListeningMediaSession } from "./listening-media-session";
import {
 initialListeningPlayerState,
 listeningPlayerStore,
 listeningSleepSchema,
 listeningStatusSchema,
 type ListeningPlayerState,
} from "./listening-player-store";
import { keepMediaSession, releaseMediaSession } from "./media-session-keeper";
import {
 dropVocabRecordings,
 silentClipSrc,
 vocabRecording,
 type SpokenWord,
} from "./vocab-recording";

/** The commands of the one player of the app. Every surface and the media keys use the same ones. */
export type ListeningPlayer = {
 /** Brings back what this learner listened to last, silent. A second call changes nothing. */
 open: (userId: string) => void;
 /** Ends the sound and empties the memory, for a sign-out. What is stored stays. */
 shutDown: () => void;
 /**
  * Starts a list from `startId`, or from its first track; shuffled without `startId`, from any.
  * Without `shuffle` the current setting stays.
  */
 playList: (list: PlayableList & { startId?: string; shuffle?: boolean }) => void;
 toggle: () => void;
 /** Also starts the sound, like `previous`, when the player was paused. */
 next: () => void;
 previous: () => void;
 /** Stays paused when it was, unlike `playFrom`. */
 seekTo: (seconds: number) => void;
 /** Reads on from a place of the text that the learner picked. */
 playFrom: (seconds: number) => void;
 /** 1 goes on and -1 goes back: by a word in a track of words, by five seconds in any other. */
 skip: (step: number) => void;
 setRate: (rate: number) => void;
 setRepeat: (repeat: ListeningRepeat) => void;
 setShuffle: (shuffle: boolean) => void;
 /** Pauses after this many minutes of listening; 0 turns the timer off. */
 sleepAfter: (minutes: number) => void;
 sleepAtTrackEnd: () => void;
 /** Follows an edit of the list that is playing; any other list is ignored. */
 updateList: (list: PlayableList) => void;
 /** Names the words that are read as the learner has them. The sound stays that of the lesson. */
 editWords: (edits: WordEdits) => void;
 /** Ends the sound, hides every player and forgets the queue. */
 close: () => void;
};

const statuses = listeningStatusSchema.enum;
const sleeps = listeningSleepSchema.enum;
const repeats = listeningRepeatSchema.enum;

/** After this much of a track, `previous` goes to its start and not to the track before it. */
const RESTART_AFTER_SEC = 3;
const CHECKPOINT_SEC = 5;
/** The words of the next track are fetched this long before the current one ends. */
const PREPARE_BEFORE_END_SEC = 45;
const SKIP_SEC = 5;
/** After this much of a word, a step back reads it again; before that, it goes to the word before. */
const REREAD_AFTER_SEC = 1.5;

/** Made for the first sound and then kept: a phone may only let an element that a tap started go on. */
const speaker: {
 audio?: HTMLAudioElement;
 otherTabs?: BroadcastChannel;
 recording?: Pick<ListeningTrack, "id" | "src" | "startSec">;
} = {};
/** Empty while nobody is signed in; then nothing is stored. */
let userId = "";
/** The words of the loaded recording, for a track of words: as they are read, and as shown. */
let recordedWords: readonly SpokenWord[] = [];
let loadedWords: readonly SpokenWord[] = [];
let wordEdits: WordEdits = {};
/** The track whose words are still being fetched. Meanwhile the element repeats a silent clip. */
let awaitedId = "";
/** The next track, once its words were asked for ahead of time. */
let preparedId = "";
let savedSec = 0;
let sleepLeftSec = 0;
/** Up to when the time with sound was counted. */
let countedAt = 0;
/** The track that is being loaded for the second time after an error. */
let retriedId = "";
/** The tracks that failed twice since the last sound, and how far each had got. */
const brokenTracks = new Map<string, number>();

function show(change: Partial<ListeningPlayerState>) {
 listeningPlayerStore.setState((state) => ({ ...state, ...change }));
}

function isLoaded() {
 return (
  speaker.recording !== undefined &&
  speaker.recording.id === listeningPlayerStore.state.queue?.currentId
 );
}

/** The sound of the element, or its silence, belongs to the current track. */
function isInElement() {
 return isLoaded() || awaitedId === listeningPlayerStore.state.queue?.currentId;
}

/** The word that is read at this place of the loaded recording. */
function wordAt(positionSec: number) {
 // A jump to the start of a word can end a little before it.
 return loadedWords.findLast(({ startSec }) => startSec <= positionSec + 0.05);
}

function setWords(words: readonly SpokenWord[]) {
 recordedWords = words;
 loadedWords = words.map((word) => editPlacedWord(word, wordEdits));
}

function editWords(edits: WordEdits) {
 wordEdits = edits;
 setWords(recordedWords);
 // While no word is on show, these may still be the words of another track.
 if (listeningPlayerStore.state.word) showWord();
}

/** The store stands still while the page is hidden, so the element is asked whenever it knows. */
export function position() {
 const { audio, recording } = speaker;
 const { positionSec, durationSec } = listeningPlayerStore.state;
 if (!audio || audio.readyState === 0 || !isLoaded()) return positionSec;
 if (recording?.startSec === undefined) return audio.currentTime;
 return Math.max(0, Math.min(durationSec, audio.currentTime - recording.startSec));
}

function showPosition() {
 show({ positionSec: position(), sleepLeftSec });
}

function savePosition() {
 const { queue } = listeningPlayerStore.state;
 const positionSec = position();
 // Another tab may have listened on since; one that did nothing must not write over it.
 if (!userId || !queue || positionSec === savedSec) return;
 savedSec = positionSec;
 writeListeningPosition(userId, { trackId: queue.currentId, positionSec });
}

function savePreferences() {
 const { rate, repeat, shuffle } = listeningPlayerStore.state;
 if (userId) writeListeningPreferences(userId, { rate, repeat, shuffle });
}

function saveQueue() {
 if (userId) writeListeningQueue(userId, listeningPlayerStore.state.queue);
}

/** Another tab may have stored a list of its own since: what plays now is what comes back. */
function saveSession() {
 saveQueue();
 savedSec = Number.NaN;
 savePosition();
}

function showMediaSession() {
 const { queue, status, durationSec, rate, word } = listeningPlayerStore.state;
 const track = queue && currentTrack(queue);
 if (!track) return;
 showListeningMediaSession(
  {
   track,
   word,
   listTitle: queue.listTitle,
   isPlaying: status !== statuses.paused,
   positionSec: position(),
   durationSec,
   rate,
  },
  {
   play: start,
   pause: () => {
    // The keys stay here while a word is read aloud, so they also have to end that.
    silenceOthers();
    pausePlayback();
   },
   previoustrack: previous,
   nexttrack: next,
   seekto: ({ seekTime = 0 }) => seekTo(seekTime),
   stop: letGo,
  },
 );
}

function silenceOthers() {
 claimAudioFocus(pausePlayback);
 pauseOtherLessonAudio(letGo);
 // Recordings of the learner's own voice play in plain elements. This player's is in no document.
 for (const media of document.querySelectorAll<HTMLMediaElement>("audio, video")) media.pause();
}

/** Stops at once and is ready to go on: a word that is read aloud takes over like this. */
function pausePlayback() {
 speaker.audio?.pause();
 showPaused();
}

function showPaused() {
 awaitedId = "";
 playerBarStore.actions.appPauses();
 releaseMediaSession();
 show({ status: statuses.paused, positionSec: position(), sleepLeftSec });
 savePosition();
 releaseAudioFocus(pausePlayback);
 showMediaSession();
}

/** Stops and gives the media keys away, because another recording or another tab wants them. */
function letGo() {
 const { audio } = speaker;
 if (audio?.src) {
  pausePlayback();
  speaker.recording = undefined;
  // Emptied, the element is not what the browser resumes when a headset key is pressed.
  audio.removeAttribute("src");
  audio.load();
 }
 playerBarStore.actions.appYields();
 closeListeningMediaSession();
}

/** Makes the current track sound from its position, and loads it first where that is needed. */
function start() {
 const { queue, rate } = listeningPlayerStore.state;
 const track = queue && currentTrack(queue);
 if (!track) return;
 const audio = openAudio();
 setElementRate(audio, rate);
 if (isLoaded()) {
  play(audio);
  return;
 }
 if (track.kind === listeningTrackKindSchema.enum.vocab) awaitWords(audio, track);
 else load(audio, track);
 // What the element had before is no longer in it.
 dropVocabRecordings(track.id);
}

/** Puts a recording into the element, at the position of the player, and plays it. */
function load(
 audio: HTMLAudioElement,
 track: Pick<ListeningTrack, "id" | "src" | "startSec">,
 words: readonly SpokenWord[] = [],
) {
 const reuse = speaker.recording?.src === track.src && audio.readyState > 0;
 speaker.recording = track;
 setWords(words);
 awaitedId = "";
 preparedId = "";
 audio.loop = false;
 if (!reuse) audio.src = track.src;
 audio.currentTime = (track.startSec ?? 0) + listeningPlayerStore.state.positionSec;
 // Seeking within a playing MP3 does not emit another play event.
 if (reuse && !audio.paused) showMediaSession();
 showWord();
 play(audio);
}

/**
 * Plays silence until the words of the track are read out. A phone then leaves the media keys to the
 * player and does not put the page to sleep, and Safari, where a tap has to start an element, lets
 * it go on with the words.
 */
function awaitWords(audio: HTMLAudioElement, track: ListeningTrack) {
 speaker.recording = undefined;
 awaitedId = track.id;
 show({ status: statuses.loading });
 audio.loop = true;
 audio.src = silentClipSrc();
 play(audio);
 vocabRecording(track).then(
  ({ src, words }) => {
   if (awaitedId === track.id) load(audio, { id: track.id, src }, words);
  },
  () => {
   if (awaitedId === track.id) handleError();
  },
 );
}

/** Asks for the words of the track that follows, so that it can start without a pause. */
function prepareNext(queue: ListeningQueue) {
 const { shuffle } = listeningPlayerStore.state;
 // What a new shuffled round starts with is only known when it starts.
 const next =
  shuffle && isLastInQueue(queue) ? undefined : nextInQueue(queue, shuffle, Math.random);
 const track = next && currentTrack(next);
 if (track?.kind !== listeningTrackKindSchema.enum.vocab || track.id === preparedId) return;
 preparedId = track.id;
 vocabRecording(track).catch(() => {});
}

function play(audio: HTMLAudioElement) {
 keepMediaSession();
 audio.play().catch((error) => {
  // A refused start has no event. A broken recording has one, and a replaced one does not matter.
  const isRefused = error instanceof DOMException && error.name === "NotAllowedError";
  if (isRefused && audio.paused) showPaused();
 });
}

/** Loading a recording sets its speed back to the default one, so both are set. */
function setElementRate(audio: HTMLAudioElement, rate: number) {
 audio.defaultPlaybackRate = rate;
 audio.playbackRate = rate;
}

/** Goes to a place in the current track of `queue`, without a sound of its own. */
function select(queue: ListeningQueue, positionSec = 0) {
 const last = listeningPlayerStore.state;
 const track = currentTrack(queue);
 const isNewTrack = track && track.id !== last.queue?.currentId;
 show({
  queue,
  positionSec,
  ...(isNewTrack && { durationSec: track.durationSec, word: undefined }),
 });
 if (speaker.audio && isLoaded()) speaker.audio.currentTime = (track?.startSec ?? 0) + positionSec;
 if (queue !== last.queue) saveQueue();
 savePosition();
}

function seekTo(seconds: number) {
 const { queue, durationSec } = listeningPlayerStore.state;
 if (queue) select(queue, Math.min(Math.max(seconds, 0), durationSec));
}

function playFrom(seconds: number) {
 const { queue, status } = listeningPlayerStore.state;
 if (!queue) return;
 // The length is a guess until the words of a track are there, so it is no limit for a place in it.
 select(queue, seconds);
 if (status === statuses.paused) start();
}

function skip(step: number) {
 const nowSec = position();
 const word = isLoaded() ? wordAt(nowSec) : undefined;
 if (!word) seekTo(nowSec + step * SKIP_SEC);
 else if (step < 0 && nowSec - word.startSec > REREAD_AFTER_SEC) seekTo(word.startSec);
 // The first word has none before it, and after the last one comes the end of the track.
 else seekTo(loadedWords[word.number - 1 + step]?.startSec ?? step * Infinity);
}

function selectNext() {
 const { queue, shuffle } = listeningPlayerStore.state;
 const following = queue && nextInQueue(queue, shuffle, Math.random);
 if (following) select(following);
 else close();
}

function next() {
 selectNext();
 start();
}

function previous() {
 const { queue } = listeningPlayerStore.state;
 if (!queue) return;
 select(position() > RESTART_AFTER_SEC ? queue : previousInQueue(queue));
 start();
}

function sleepAfter(minutes: number) {
 sleepLeftSec = minutes * 60;
 show({ sleep: minutes > 0 ? sleeps.minutes : sleeps.off, sleepLeftSec });
}

/** Ends the sound and forgets everything but `preferences`. */
function empty(preferences: Partial<ListeningPlayerState>) {
 letGo();
 dropVocabRecordings();
 sleepLeftSec = 0;
 listeningPlayerStore.setState(() => ({ ...initialListeningPlayerState, ...preferences }));
}

function close() {
 const { rate, repeat, shuffle } = listeningPlayerStore.state;
 empty({ rate, repeat, shuffle });
 saveQueue();
}

function shutDown() {
 empty({});
 userId = "";
}

function handlePlay(audio: HTMLAudioElement) {
 silenceOthers();
 playerBarStore.actions.appPlays();
 speaker.otherTabs?.postMessage("playing");
 saveSession();
 const hasSound = audio.readyState >= audio.HAVE_FUTURE_DATA;
 show({ hasError: false, ...(!hasSound && { status: statuses.loading }) });
 showMediaSession();
}

function handlePlaying() {
 countedAt = performance.now();
 forgetErrors();
 show({ status: statuses.playing });
 showMediaSession();
}

function handleTimeUpdate(audio: HTMLAudioElement) {
 // While a recording is still being opened, its position says nothing.
 if (audio.readyState === 0) return;
 const { queue, status, sleep, durationSec } = listeningPlayerStore.state;
 const now = performance.now();
 if (status === statuses.playing && sleep === sleeps.minutes) {
  sleepLeftSec -= (now - countedAt) / 1000;
  if (sleepLeftSec <= 0) {
   sleepAfter(0);
   pausePlayback();
  }
 }
 countedAt = now;
 const startSec = speaker.recording?.startSec;
 const nowSec = position();
 if (startSec !== undefined && !audio.paused && audio.currentTime >= startSec + durationSec) {
  handleEnded();
  return;
 }
 if (Math.abs(nowSec - savedSec) >= CHECKPOINT_SEC) savePosition();
 if (!document.hidden) showPosition();
 showWord();
 if (queue && durationSec - nowSec < PREPARE_BEFORE_END_SEC) prepareNext(queue);
}

/** Names the word that is being read, also on the lock screen. */
function showWord() {
 const word = wordAt(position());
 if (word === listeningPlayerStore.state.word) return;
 show({ word });
 showMediaSession();
}

function handleMetadata(audio: HTMLAudioElement) {
 const startSec = speaker.recording?.startSec ?? 0;
 const target = startSec + listeningPlayerStore.state.positionSec;
 // A browser may have dropped the position that was set before it knew the recording.
 if (audio.currentTime < target - 1 || audio.currentTime < startSec) audio.currentTime = target;
}

function handleEnded() {
 const { queue, status, repeat, sleep } = listeningPlayerStore.state;
 // Paused at the very end, by a tap or by a seek, the player does not go on by itself.
 if (!queue || status === statuses.paused) return;
 const isOver = sleep === sleeps.trackEnd || (repeat === repeats.off && isLastInQueue(queue));
 if (repeat === repeats.one && !queue.currentIsRemoved) select(queue);
 else selectNext();
 if (sleep === sleeps.trackEnd) sleepAfter(0);
 if (isOver) pausePlayback();
 else start();
}

function forgetErrors() {
 retriedId = "";
 brokenTracks.clear();
}

function handleError() {
 const { queue, status, repeat } = listeningPlayerStore.state;
 if (!queue) return;
 showPosition();
 savePosition();
 speaker.recording = undefined;
 awaitedId = "";
 // The next start loads it again.
 if (status === statuses.paused) return;
 if (retriedId !== queue.currentId) {
  retriedId = queue.currentId;
  start();
  return;
 }
 if (!brokenTracks.has(queue.currentId)) brokenTracks.set(queue.currentId, position());
 const isOver = repeat === repeats.off && isLastInQueue(queue);
 if (isOver || queue.order.every((id) => brokenTracks.has(id))) {
  giveUp(queue);
 } else {
  next();
 }
}

/** Nothing could be loaded: the player waits where the sound broke off. */
function giveUp(queue: ListeningQueue) {
 const firstBroken = [...brokenTracks].find(([trackId]) => queue.order.includes(trackId));
 forgetErrors();
 if (firstBroken) {
  const [trackId, positionSec] = firstBroken;
  select(moveInQueue(queue, trackId), positionSec);
 }
 show({ hasError: true });
 pausePlayback();
}

function openAudio() {
 if (speaker.audio) return speaker.audio;
 const audio = new Audio();
 speaker.audio = audio;
 const on = (
  type: keyof HTMLMediaElementEventMap,
  handle: (audio: HTMLAudioElement) => void,
  // What a replaced recording still reports is about a track that is over.
  concernsPlayer = isLoaded,
 ) =>
  audio.addEventListener(type, () => {
   if (concernsPlayer()) handle(audio);
  });
 // The silence before a track of words is already that track: it can be paused, by a headset too.
 on("play", handlePlay, isInElement);
 on("playing", handlePlaying);
 on("waiting", () => show({ status: statuses.loading }));
 on(
  "pause",
  () => {
   // The browser pauses a track that ends a moment before it says so.
   if (!audio.ended) showPaused();
  },
  isInElement,
 );
 on("ended", handleEnded);
 on("error", handleError);
 on("timeupdate", handleTimeUpdate);
 on("loadedmetadata", handleMetadata);
 on("durationchange", () => {
  if (speaker.recording?.startSec === undefined && Number.isFinite(audio.duration)) {
   show({ durationSec: audio.duration });
  }
  showMediaSession();
 });
 on("seeked", showMediaSession);
 on("ratechange", showMediaSession);

 registerLessonAudioStop(letGo);
 // The event of an element on the page does not bubble, so it is caught on its way down.
 document.addEventListener("play", letGo, true);
 speaker.otherTabs = new BroadcastChannel("hanzihome:listening");
 speaker.otherTabs.addEventListener("message", letGo);
 document.addEventListener("visibilitychange", () => {
  if (document.hidden) savePosition();
  else showPosition();
 });
 window.addEventListener("pagehide", savePosition);
 return audio;
}

export const listeningPlayer: ListeningPlayer = {
 open: (nextUserId) => {
  if (nextUserId === userId) return;
  shutDown();
  userId = nextUserId;
  const { queue, positionSec } = readListeningSession(userId);
  const track = queue && currentTrack(queue);
  savedSec = positionSec;
  show({
   ...readListeningPreferences(userId),
   ...(track && { queue, positionSec, durationSec: track.durationSec }),
  });
 },
 shutDown,
 playList: ({ shuffle = listeningPlayerStore.state.shuffle, ...list }) => {
  if (list.tracks.length === 0) return;
  show({ shuffle });
  savePreferences();
  forgetErrors();
  select(startQueue(list, shuffle, Math.random));
  start();
 },
 toggle: () => {
  if (listeningPlayerStore.state.status === statuses.paused) start();
  else pausePlayback();
 },
 next,
 previous,
 seekTo,
 playFrom,
 skip,
 setRate: (rate) => {
  show({ rate });
  savePreferences();
  if (speaker.audio) setElementRate(speaker.audio, rate);
 },
 setRepeat: (repeat) => {
  show({ repeat });
  savePreferences();
 },
 setShuffle: (shuffle) => {
  const { queue } = listeningPlayerStore.state;
  show({ shuffle, ...(queue && { queue: reorderQueue(queue, shuffle, Math.random) }) });
  savePreferences();
  saveQueue();
 },
 sleepAfter,
 sleepAtTrackEnd: () => {
  sleepLeftSec = 0;
  show({ sleep: sleeps.trackEnd, sleepLeftSec });
 },
 updateList: (list) => {
  const { queue, shuffle } = listeningPlayerStore.state;
  if (queue?.listId !== list.listId) return;
  show({ queue: followList(queue, list, shuffle) });
  saveQueue();
 },
 editWords,
 close,
};
