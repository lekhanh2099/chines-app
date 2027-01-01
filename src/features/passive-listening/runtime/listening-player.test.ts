import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ListeningTrack } from "../model/listening-track.schemas";

/** Stands in for the voice pack: a test decides when the words of a track are read out. */
const readings = vi.hoisted(() => ({
 asked: new Map<string, PromiseWithResolvers<object>>(),
 drop: vi.fn(),
}));
vi.mock("./vocab-recording", () => ({
 silentClipSrc: () => "silence",
 vocabRecording: ({ id }: { id: string }) => {
  const reading = readings.asked.get(id) ?? Promise.withResolvers<object>();
  readings.asked.set(id, reading);
  return reading.promise;
 },
 dropVocabRecordings: readings.drop,
}));

/**
 * Behaves like the element of a browser where the player depends on it: events come later than the
 * call that causes them, a new source drops the ones still waiting, and the end of a track first
 * pauses it. `flush` lets the browser get to its events.
 */
class TestAudio extends EventTarget {
 readonly HAVE_FUTURE_DATA = 3;
 readyState = 0;
 duration = Number.NaN;
 paused = true;
 ended = false;
 playbackRate = 1;
 defaultPlaybackRate = 1;
 loop = false;
 refusal = "";
 loads: string[] = [];
 private time = 0;
 private source = "";
 private waiting: string[] = [];

 get src() {
  return this.source;
 }
 set src(source: string) {
  this.source = source;
  this.loads.push(source);
  this.load();
 }
 get currentTime() {
  return this.time;
 }
 set currentTime(time: number) {
  this.time = time;
  this.ended = false;
  if (this.readyState > 0) this.queue("timeupdate", "seeked");
 }
 removeAttribute() {
  this.source = "";
 }
 load() {
  this.waiting = [];
  this.readyState = 0;
  this.duration = Number.NaN;
  this.time = 0;
  this.paused = true;
  this.ended = false;
  this.playbackRate = this.defaultPlaybackRate;
  this.queue("emptied", "timeupdate");
 }
 async play() {
  if (this.refusal) throw new DOMException("refused", this.refusal);
  if (!this.paused) return;
  if (this.ended) this.currentTime = 0;
  this.paused = false;
  this.queue("play", this.readyState >= this.HAVE_FUTURE_DATA ? "playing" : "waiting");
 }
 pause() {
  if (this.paused) return;
  this.paused = true;
  this.queue("timeupdate", "pause");
 }
 queue(...types: string[]) {
  this.waiting.push(...types);
 }
 async flush() {
  await Promise.resolve();
  for (let type = this.waiting.shift(); type; type = this.waiting.shift()) {
   this.dispatchEvent(new Event(type));
   await Promise.resolve();
  }
 }

 /** The recording arrives. */
 async arrive(duration = 60) {
  await this.flush();
  this.readyState = 4;
  this.duration = duration;
  this.queue("durationchange", "loadedmetadata");
  if (!this.paused) this.queue("playing");
  await this.flush();
 }
 /** Sound for this many seconds of the recording. */
 async sound(seconds: number) {
  for (let left = seconds; left > 0 && !this.paused; left -= 0.25) {
   this.time += 0.25;
   vi.advanceTimersByTime(250 / this.playbackRate);
   this.queue("timeupdate");
   await this.flush();
  }
 }
 async end() {
  this.time = this.duration;
  this.ended = true;
  if (!this.paused) this.queue("timeupdate", "pause");
  this.paused = true;
  this.queue("ended");
  await this.flush();
 }
 /** The recording cannot be read. */
 async fail() {
  await this.flush();
  this.queue("error");
  await this.flush();
 }
}

class TestStorage {
 private values = new Map<string, string>();
 writes: string[] = [];
 getItem(key: string) {
  return this.values.get(key) ?? null;
 }
 setItem(key: string, value: string) {
  this.values.set(key, value);
  this.writes.push(key);
 }
}

class TestChannel extends EventTarget {
 postMessage = vi.fn();
 constructor() {
  super();
  channels.push(this);
 }
}

const track = (id: string): ListeningTrack => ({
 id,
 src: `/audio/${id}.mp3`,
 title: `Track ${id}`,
 kind: "text",
 bookId: "book",
 bookTitle: "Book",
 lessonNumber: 1,
 durationSec: 60,
 cover: { glyph: "听", tone: "accent" },
 href: "/skills",
});
const list = (...ids: string[]) => ({
 listId: "list",
 listTitle: "List",
 tracks: ids.map(track),
});
/** Tracks whose id starts with "words" are read out word by word, the others are recordings. */
const mixedList = (...ids: string[]) => ({
 ...list(),
 tracks: ids.map((id): ListeningTrack => {
  const isWords = id.startsWith("words");
  return { ...track(id), ...(isWords && { kind: "vocab", wordCount: 3 }) };
 }),
});

let audios: TestAudio[] = [];
let channels: TestChannel[] = [];
let storage = new TestStorage();
/** What the page has in elements of its own, such as the learner's recorded voice. */
let recordings: TestAudio[] = [];
const newPage = () =>
 Object.assign(new EventTarget(), { hidden: false, querySelectorAll: () => recordings });
let page = newPage();
let mediaKeys = new Map<string, MediaSessionActionHandler | null>();
let mediaSession = {
 metadata: null,
 playbackState: "none",
 setActionHandler: (key: string, handler: MediaSessionActionHandler | null) =>
  mediaKeys.set(key, handler),
 setPositionState: vi.fn(),
};

/** A freshly opened page. */
async function openPage(userId = "learner") {
 vi.resetModules();
 audios = [];
 channels = [];
 recordings = [];
 page = newPage();
 mediaKeys = new Map();
 mediaSession = { ...mediaSession, metadata: null, playbackState: "none" };
 vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: storage }));
 vi.stubGlobal("document", page);
 vi.stubGlobal("navigator", { mediaSession });
 const { listeningPlayer: player } = await import("./listening-player");
 const { listeningPlayerStore: store } = await import("./listening-player-store");
 player.open(userId);
 return { player, store, currentId: () => store.state.queue?.currentId };
}

/** A page where a list plays from its first track. */
async function playPage(...ids: string[]) {
 const opened = await openPage();
 opened.player.playList(list(...ids));
 const [audio] = audios;
 await audio.arrive();
 return { ...opened, audio };
}

beforeEach(() => {
 vi.useFakeTimers({ toFake: ["performance"] });
 storage = new TestStorage();
 readings.asked.clear();
 readings.drop.mockClear();
 vi.stubGlobal(
  "Audio",
  class extends TestAudio {
   constructor() {
    super();
    audios.push(this);
   }
  },
 );
 vi.stubGlobal("BroadcastChannel", TestChannel);
 vi.stubGlobal(
  "MediaMetadata",
  class {
   constructor(init: MediaMetadataInit) {
    Object.assign(this, init);
   }
  },
 );
});
afterEach(() => {
 vi.useRealTimers();
 vi.unstubAllGlobals();
});

describe("status", () => {
 it("follows the element from the first tap to a pulled out headset", async () => {
  const { player, store } = await openPage();
  player.playList(list("a", "b"));
  const [audio] = audios;
  await audio.flush();
  expect(store.state.status).toBe("loading");

  await audio.arrive(61.5);
  expect(store.state).toMatchObject({ status: "playing", durationSec: 61.5 });

  audio.queue("waiting");
  await audio.flush();
  expect(store.state.status).toBe("loading");
  audio.queue("playing");
  await audio.flush();

  audio.pause();
  await audio.flush();
  expect(store.state.status).toBe("paused");
  player.toggle();
  await audio.flush();
  expect(store.state.status).toBe("playing");
  expect(audio.loads).toEqual(["/audio/a.mp3"]);
 });

 it("is paused when the browser refuses to start, and does not mind a replaced start", async () => {
  const { player, store, audio } = await playPage("a", "b");
  audio.refusal = "AbortError";
  player.next();
  await audio.flush();
  expect(store.state.status).toBe("playing");
  audio.refusal = "NotAllowedError";
  player.next();
  await audio.flush();
  expect(store.state).toMatchObject({ status: "paused", hasError: false });
 });
});

describe("the end of a track", () => {
 it("goes on with the next one and never looks paused in between", async () => {
  const { store, currentId, audio } = await playPage("a", "b");
  const seen = new Set<string>();
  store.subscribe(({ status }) => seen.add(status));
  await audio.end();
  expect(currentId()).toBe("b");
  await audio.arrive();
  await audio.end();
  expect(currentId()).toBe("a");
  expect(audio.loads).toEqual(["/audio/a.mp3", "/audio/b.mp3", "/audio/a.mp3"]);
  expect([...seen].toSorted()).toEqual(["loading", "playing"]);
  expect(audios).toHaveLength(1);
 });

 it("plays one track over and over without loading it again, until `next`", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b");
  player.setRepeat("one");
  await audio.end();
  expect(currentId()).toBe("a");
  expect(store.state).toMatchObject({ status: "playing", positionSec: 0 });
  expect(audio.loads).toHaveLength(1);
  player.next();
  expect(currentId()).toBe("b");
 });

 it("stops at the first track after a list that is not repeated", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b");
  player.setRepeat("off");
  await audio.end();
  await audio.arrive();
  expect(store.state.status).toBe("playing");
  await audio.end();
  expect(currentId()).toBe("a");
  expect(store.state).toMatchObject({ status: "paused", positionSec: 0, hasError: false });
  player.toggle();
  await audio.arrive();
  expect(store.state.status).toBe("playing");
 });
});

describe("parts of the same recording", () => {
 const recording = {
  ...list(),
  tracks: [
   { ...track("reading"), src: "/audio/lesson.mp3", startSec: 0.35, durationSec: 10 },
   { ...track("dialogue"), src: "/audio/lesson.mp3", startSec: 12, durationSec: 15 },
   track("next"),
  ],
 };

 it("advances inside the MP3 and seeks, repeats and resumes on the clock of the part", async () => {
  const { player, store, currentId } = await openPage();
  player.playList(recording);
  const [audio] = audios;
  await audio.arrive(60);
  expect(audio.currentTime).toBe(0.35);
  expect(store.state.durationSec).toBe(10);
  page.hidden = true;
  await audio.sound(10);
  expect(currentId()).toBe("dialogue");
  expect(audio.loads).toEqual(["/audio/lesson.mp3"]);
  expect(audio.currentTime).toBe(12);
  expect(store.state).toMatchObject({ durationSec: 15, positionSec: 0 });
  page.hidden = false;
  player.setRepeat("one");
  player.seekTo(14);
  await audio.sound(1);
  expect(currentId()).toBe("dialogue");
  expect(audio.currentTime).toBe(12);
  player.playFrom(5);
  await audio.flush();
  expect(audio.currentTime).toBe(17);
  expect(mediaSession.setPositionState).toHaveBeenLastCalledWith({
   position: 5,
   duration: 15,
   playbackRate: 1,
  });
  player.toggle();
  const later = await openPage();
  expect(later.store.state).toMatchObject({ positionSec: 5, durationSec: 15, status: "paused" });
  later.player.toggle();
  expect(audios[0].currentTime).toBe(17);
  audios[0].currentTime = 0;
  await audios[0].arrive();
  expect(audios[0].currentTime).toBe(17);
 });

 it("stops the original sound at a sleep boundary and does not advance a paused seek", async () => {
  const { player, store, currentId } = await openPage();
  player.playList({ ...recording, startId: "dialogue" });
  const [audio] = audios;
  await audio.arrive();
  player.toggle();
  player.seekTo(90);
  await audio.flush();
  expect(audio.currentTime).toBe(27);
  expect(currentId()).toBe("dialogue");
  player.seekTo(-1);
  expect(audio.currentTime).toBe(12);
  player.sleepAtTrackEnd();
  player.toggle();
  await audio.sound(15);
  expect(audio.paused).toBe(true);
  expect(currentId()).toBe("next");
  expect(store.state).toMatchObject({ status: "paused", positionSec: 0, sleep: "off" });
 });

 it("stops a single part without leaking the rest of the recording when repeat is off", async () => {
  const { player, store } = await openPage();
  player.setRepeat("off");
  player.playList({ ...recording, tracks: [recording.tracks[1]] });
  const [audio] = audios;
  await audio.arrive();
  await audio.sound(15);
  expect(audio).toMatchObject({ paused: true, currentTime: 12 });
  expect(store.state).toMatchObject({ status: "paused", positionSec: 0 });
 });
});

describe("on Android, behind a locked screen", () => {
 const playPhone = async (...ids: string[]) => {
  const opened = await openPage();
  vi.stubGlobal("navigator", { mediaSession, userAgent: "Linux; Android 16" });
  opened.player.playList(list(...ids));
  const [audio, keeper] = audios;
  await audio.arrive();
  return { ...opened, audio, keeper };
 };

 it("always has an element that plays while the next track is being loaded", async () => {
  const { currentId, audio, keeper } = await playPhone("a", "b");
  expect(keeper).toMatchObject({ loop: true, paused: false });
  await audio.end();
  expect(currentId()).toBe("b");
  expect(audio.readyState).toBe(0);
  expect(keeper.paused).toBe(false);
  await audio.arrive();
  expect(audios).toHaveLength(2);
 });

 it("is silent for the phone too once the player is paused, at its end or closed", async () => {
  const { player, audio, keeper } = await playPhone("a", "b");
  player.toggle();
  expect(keeper.paused).toBe(true);
  player.toggle();
  expect(keeper.paused).toBe(false);

  player.setRepeat("off");
  player.next();
  await audio.arrive();
  await audio.end();
  expect(keeper.paused).toBe(true);

  player.toggle();
  expect(keeper.paused).toBe(false);
  player.close();
  expect(keeper.paused).toBe(true);
 });
});

describe("previous and seeking", () => {
 it("goes to the start of a track first, and to the one before right after it", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b");
  player.next();
  await audio.arrive();
  await audio.sound(4);
  player.previous();
  expect(currentId()).toBe("b");
  expect(store.state.positionSec).toBe(0);
  await audio.sound(2);
  player.previous();
  expect(currentId()).toBe("a");
  await audio.arrive();
  await audio.sound(1);
  player.previous();
  expect(currentId()).toBe("a");
  expect(audio.currentTime).toBe(0);
 });

 it("stays paused, also at the end of the track, and stays inside the track", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b");
  player.toggle();
  player.seekTo(30);
  await audio.flush();
  expect(store.state).toMatchObject({ status: "paused", positionSec: 30 });
  player.seekTo(500);
  expect(audio.currentTime).toBe(60);
  await audio.end();
  expect(currentId()).toBe("a");
  expect(store.state.status).toBe("paused");
  player.seekTo(-5);
  expect(audio.currentTime).toBe(0);
 });

 it("reads on from a picked line, also after a pause and before anything is loaded", async () => {
  const { player, store, audio } = await playPage("a");
  player.playFrom(30);
  await audio.flush();
  expect(audio.loads).toHaveLength(1);
  expect(store.state).toMatchObject({ status: "playing", positionSec: 30 });

  player.toggle();
  await audio.flush();
  player.playFrom(12);
  await audio.flush();
  expect(store.state).toMatchObject({ status: "playing", positionSec: 12 });

  const { player: reopened } = await openPage();
  reopened.playFrom(20);
  const [reloaded] = audios;
  await reloaded.arrive();
  expect(reloaded).toMatchObject({ paused: false, currentTime: 20 });
 });
});

describe("speed", () => {
 it("applies to every track and is remembered", async () => {
  const { player, audio } = await playPage("a", "b");
  player.setRate(1.25);
  expect(audio.playbackRate).toBe(1.25);
  await audio.end();
  expect(audio.playbackRate).toBe(1.25);
  expect((await openPage()).store.state.rate).toBe(1.25);
 });
});

describe("the sleep timer", () => {
 it("counts the time with sound at any speed, also in a hidden page, and turns itself off", async () => {
  const { player, store, audio } = await playPage("a", "b");
  player.setRate(1.5);
  player.sleepAfter(1);
  await audio.sound(30);
  expect(store.state.sleepLeftSec).toBeCloseTo(40);
  player.toggle();
  await audio.flush();
  vi.advanceTimersByTime(600_000);
  player.toggle();
  await audio.flush();
  page.hidden = true;
  await audio.sound(59);
  expect(store.state.status).toBe("playing");
  await audio.sound(2);
  expect(store.state).toMatchObject({ status: "paused", sleep: "off", sleepLeftSec: 0 });
 });

 it("waits at the start of the next track after the end of this one", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b");
  player.sleepAtTrackEnd();
  await audio.end();
  expect(currentId()).toBe("b");
  expect(store.state).toMatchObject({ status: "paused", positionSec: 0, sleep: "off" });
  player.toggle();
  await audio.arrive();
  expect(audio.src).toBe("/audio/b.mp3");
  expect(store.state.status).toBe("playing");
 });
});

describe("one sound at a time", () => {
 it("is silenced by a word that is read aloud and keeps the headset keys for both", async () => {
  const { store, audio } = await playPage("a");
  const { claimAudioFocus } = await import("@/lib/audio/audio-focus");
  const stopSpeech = vi.fn();
  claimAudioFocus(stopSpeech);
  expect(audio.paused).toBe(true);
  expect(store.state.status).toBe("paused");
  mediaKeys.get("pause")?.({ action: "pause" });
  expect(stopSpeech).toHaveBeenCalledTimes(1);

  claimAudioFocus(stopSpeech);
  mediaKeys.get("play")?.({ action: "play" });
  await audio.flush();
  expect(stopSpeech).toHaveBeenCalledTimes(2);
  expect(store.state.status).toBe("playing");
  expect(audio.loads).toHaveLength(1);
 });

 it("leaves the media keys to a lesson recording and goes on from the same place", async () => {
  const { player, store, audio } = await playPage("a");
  const lessons = await import("@/features/hanzihome/listening/shared-lesson-audio");
  const stopLesson = vi.fn();
  lessons.registerLessonAudioStop(stopLesson);
  await audio.sound(12);
  lessons.pauseOtherLessonAudio(stopLesson);
  await audio.flush();
  expect(store.state).toMatchObject({ status: "paused", positionSec: 12 });
  expect(audio.src).toBe("");
  expect(mediaKeys.get("play")).toBeNull();
  expect(stopLesson).not.toHaveBeenCalled();

  player.toggle();
  await audio.arrive();
  expect(stopLesson).toHaveBeenCalledTimes(1);
  expect(audio.src).toBe("/audio/a.mp3");
  expect(audio.currentTime).toBe(12);
  expect(mediaKeys.get("play")).not.toBeNull();
 });

 it("takes turns with a recording on the page that knows nothing of it", async () => {
  const { player, store, audio } = await playPage("a");
  const recording = new TestAudio();
  recordings.push(recording);
  await recording.play();
  page.dispatchEvent(new Event("play"));
  expect(store.state.status).toBe("paused");

  player.toggle();
  await audio.arrive();
  expect(recording.paused).toBe(true);
  expect(store.state.status).toBe("playing");
 });

 it("is silenced by another tab", async () => {
  const { store } = await playPage("a");
  const [channel] = channels;
  expect(channel.postMessage).toHaveBeenCalledTimes(1);
  channel.dispatchEvent(new Event("message"));
  expect(store.state.status).toBe("paused");
 });
});

describe("a recording that does not load", () => {
 it("is tried again at the same place and then left out", async () => {
  const { store, currentId, audio } = await playPage("a", "b");
  await audio.sound(20);
  await audio.fail();
  expect(audio.loads).toEqual(["/audio/a.mp3", "/audio/a.mp3"]);
  expect(audio.currentTime).toBe(20);
  await audio.fail();
  expect(currentId()).toBe("b");
  await audio.arrive();
  expect(store.state).toMatchObject({ status: "playing", hasError: false });
 });

 it("has a second try again after there was sound", async () => {
  const { currentId, audio } = await playPage("a", "b");
  await audio.fail();
  await audio.arrive();
  await audio.fail();
  expect(currentId()).toBe("a");
 });

 it("stops where the sound broke off when nothing loads, and `play` tries again", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b", "c");
  await audio.end();
  await audio.arrive();
  await audio.sound(20);
  for (let attempt = 0; attempt < 6; attempt += 1) await audio.fail();
  expect(currentId()).toBe("b");
  expect(store.state).toMatchObject({ status: "paused", hasError: true, positionSec: 20 });
  expect(audio.loads).toHaveLength(7);

  player.toggle();
  await audio.arrive();
  expect(audio.currentTime).toBe(20);
  expect(store.state).toMatchObject({ status: "playing", hasError: false });
 });

 it("reports the error at the end of a list that is not repeated", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b");
  player.setRepeat("off");
  player.next();
  await audio.fail();
  await audio.fail();
  expect(currentId()).toBe("b");
  expect(store.state).toMatchObject({ status: "paused", hasError: true });
 });

 it("leaves a paused player alone", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b");
  await audio.sound(10);
  player.toggle();
  await audio.fail();
  expect(currentId()).toBe("a");
  expect(store.state).toMatchObject({ status: "paused", positionSec: 10, hasError: false });
  player.toggle();
  await audio.arrive();
  expect(audio.currentTime).toBe(10);
 });
});

describe("coming back", () => {
 it("shows the last track at its place and makes no sound by itself", async () => {
  const { player, audio } = await playPage("a", "b");
  player.next();
  await audio.arrive();
  await audio.sound(17);
  window.dispatchEvent(new Event("pagehide"));

  const { player: later, store, currentId } = await openPage();
  expect(currentId()).toBe("b");
  expect(store.state).toMatchObject({ status: "paused", positionSec: 17, durationSec: 60 });
  expect(audios).toHaveLength(0);
  later.open("learner");
  expect(store.state.positionSec).toBe(17);

  later.toggle();
  expect(audios[0].currentTime).toBe(17);
  await audios[0].arrive();
  expect(store.state.status).toBe("playing");
 });

 it("saves the place every few seconds, also in a hidden page that shows nothing", async () => {
  const { store, audio } = await playPage("a");
  await audio.sound(1);
  page.hidden = true;
  const { positionSec } = store.state;
  storage.writes = [];
  await audio.sound(20);
  expect(store.state.positionSec).toBe(positionSec);
  expect(storage.writes).toHaveLength(4);
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(store.state.positionSec).toBe(21);
 });

 it("does not write over what another tab listened to in the meantime", async () => {
  const { audio } = await playPage("a");
  await audio.sound(10);
  await openPage();
  storage.writes = [];
  window.dispatchEvent(new Event("pagehide"));
  expect(storage.writes).toEqual([]);
 });

 it("brings back what the tab that played last was on", async () => {
  const { player, audio } = await playPage("a");
  await audio.sound(10);
  player.toggle();
  await audio.flush();

  // The second tab plays a list of its own, and then the first one goes on where it was.
  await playPage("b");
  player.toggle();
  await audio.flush();

  const { store, currentId } = await openPage();
  expect(currentId()).toBe("a");
  expect(store.state.positionSec).toBe(10);
 });

 it("keeps what a learner listened to from the next one", async () => {
  const { player, store, audio } = await playPage("a");
  await audio.sound(10);
  player.shutDown();
  expect(audio.src).toBe("");
  expect(store.state.queue).toBeUndefined();
  player.open("another");
  expect(store.state.queue).toBeUndefined();
  player.open("learner");
  expect(store.state).toMatchObject({ status: "paused", positionSec: 10 });
 });

 it("forgets the queue but not the preferences when the player is closed", async () => {
  const { player, store, audio } = await playPage("a");
  player.setRepeat("one");
  player.setShuffle(true);
  player.close();
  expect(audio.src).toBe("");
  expect(store.state).toMatchObject({ status: "paused", repeat: "one", shuffle: true });
  expect(store.state.queue).toBeUndefined();
  const { store: later } = await openPage();
  expect(later.state).toMatchObject({ repeat: "one", shuffle: true });
  expect(later.state.queue).toBeUndefined();
 });
});

describe("an edited list", () => {
 it("lets the current track end and then leaves it out", async () => {
  const { player, store, currentId, audio } = await playPage("a", "b");
  player.updateList({ ...list("x"), listId: "other" });
  expect(store.state.queue?.tracks).toHaveLength(2);
  player.setRepeat("one");
  player.updateList(list("b", "c"));
  expect(store.state.status).toBe("playing");
  await audio.end();
  expect(currentId()).toBe("b");
  expect(store.state.queue?.order).toEqual(["b", "c"]);
 });

 it("closes the player after the last track of an emptied list", async () => {
  const { player, store, audio } = await playPage("a", "b");
  player.updateList(list());
  expect(store.state.status).toBe("playing");
  await audio.end();
  expect(store.state.queue).toBeUndefined();
  expect(store.state.status).toBe("paused");
  expect(audio.src).toBe("");
 });
});

describe("the lock screen", () => {
 it("shows the track and gives its keys to the player", async () => {
  const { store, currentId, audio } = await playPage("a", "b");
  expect(mediaSession.metadata).toMatchObject({ title: "Track a", artist: "Book", album: "List" });
  expect(mediaSession.playbackState).toBe("playing");
  mediaKeys.get("nexttrack")?.({ action: "nexttrack" });
  await audio.arrive();
  expect(currentId()).toBe("b");
  expect(mediaSession.metadata).toMatchObject({ title: "Track b" });
  mediaKeys.get("seekto")?.({ action: "seekto", seekTime: 42 });
  await audio.flush();
  expect(audio.currentTime).toBe(42);
  expect(mediaSession.setPositionState).toHaveBeenLastCalledWith({
   duration: 60,
   playbackRate: 1,
   position: 42,
  });
  mediaKeys.get("pause")?.({ action: "pause" });
  expect(store.state.status).toBe("paused");
  expect(mediaSession.playbackState).toBe("paused");
  mediaKeys.get("previoustrack")?.({ action: "previoustrack" });
  expect(store.state.positionSec).toBe(0);
  mediaKeys.get("stop")?.({ action: "stop" });
  expect(mediaSession.playbackState).toBe("none");
  expect(store.state.queue).toBeDefined();
 });
});

describe("a track of words", () => {
 const words = [
  { hanzi: "开户", pinyin: "kāihù", meaning: "mở tài khoản" },
  { hanzi: "汇款", pinyin: "huìkuǎn", meaning: "chuyển tiền" },
  { hanzi: "柜台", pinyin: "guìtái", meaning: "quầy" },
 ].map((word, index) => ({
  ...word,
  id: `row-${index}`,
  wordId: word.hanzi,
  traditional: "",
  hanviet: "",
  pos: "",
  number: index + 1,
  startSec: index * 6,
 }));

 /** A list that starts with words that are still being fetched. */
 async function awaitPage(...ids: string[]) {
  const opened = await openPage();
  opened.player.playList(mixedList(...ids));
  const [audio] = audios;
  await audio.arrive(5);
  /** The words of a track are read out in a file of `durationSec`. */
  const read = async (id: string, durationSec = 60) => {
   readings.asked.get(id)?.resolve({ src: `blob:${id}`, words });
   await readings.asked.get(id)?.promise;
   if (audio.src === `blob:${id}`) await audio.arrive(durationSec);
  };
  return { ...opened, audio, read };
 }

 it("starts with silence and goes on with the words, from the place of the learner", async () => {
  const { player, store, audio, read } = await awaitPage("words");
  expect(audio).toMatchObject({ src: "silence", loop: true, paused: false });
  expect(store.state).toMatchObject({ status: "loading", positionSec: 0, durationSec: 60 });
  player.seekTo(13);
  await read("words", 58);
  expect(audio).toMatchObject({ src: "blob:words", loop: false, currentTime: 13 });
  expect(store.state).toMatchObject({ status: "playing", durationSec: 58, word: words[2] });
 });

 it("does not start by itself after a pause in the silence, by a tap or by a headset", async () => {
  const { player, store, audio, read } = await awaitPage("words");
  player.toggle();
  await audio.flush();
  expect(store.state.status).toBe("paused");
  player.toggle();
  await audio.flush();
  expect(store.state.status).toBe("loading");
  audio.pause();
  await audio.flush();
  expect(store.state.status).toBe("paused");

  await read("words");
  expect(audio.src).toBe("silence");
  player.toggle();
  await read("words");
  expect(store.state.status).toBe("playing");
  expect(audio.src).toBe("blob:words");
 });

 it("gives way to another sound and to another track in the silence", async () => {
  const { player, store, currentId, audio, read } = await awaitPage("words", "a");
  const { claimAudioFocus } = await import("@/lib/audio/audio-focus");
  claimAudioFocus(vi.fn());
  expect(audio.paused).toBe(true);
  expect(store.state.status).toBe("paused");

  player.toggle();
  player.next();
  await audio.arrive();
  await read("words");
  expect(currentId()).toBe("a");
  expect(audio).toMatchObject({ src: "/audio/a.mp3", loop: false });
  expect(store.state).toMatchObject({ status: "playing", word: undefined });
 });

 it("leaves the media keys to a lesson recording in the silence", async () => {
  const { player, store, audio } = await awaitPage("words");
  const lessons = await import("@/features/hanzihome/listening/shared-lesson-audio");
  lessons.pauseOtherLessonAudio(vi.fn());
  await audio.flush();
  expect(store.state.status).toBe("paused");
  expect(audio.src).toBe("");
  expect(mediaKeys.get("play")).toBeNull();

  // Also after a pause: a headset must not bring back the silence.
  player.toggle();
  player.toggle();
  expect(audio.src).toBe("silence");
  lessons.pauseOtherLessonAudio(vi.fn());
  expect(audio.src).toBe("");
 });

 it("names the word that is read, also on the lock screen of a hidden page", async () => {
  const { store, audio, read } = await awaitPage("words", "a");
  expect(mediaSession.metadata).toMatchObject({ title: "Track words", artist: "Book" });
  const { metadata } = mediaSession;
  await read("words", 18);
  expect(metadata).toMatchObject({ title: "开户 kāihù", artist: "mở tài khoản", album: "List" });
  page.hidden = true;
  await audio.sound(7);
  expect(store.state.word).toEqual(words[1]);
  expect(metadata).toMatchObject({ title: "汇款 huìkuǎn", artist: "chuyển tiền" });
  expect(mediaSession.metadata).toBe(metadata);

  await audio.end();
  expect(store.state.word).toBeUndefined();
  await audio.arrive();
  expect(mediaSession.metadata).toMatchObject({ title: "Track a", artist: "Book" });
 });

 it("shows the words as the learner edited them, also while one is read", async () => {
  const { player, store, audio, read } = await awaitPage("words", "a");
  const editedAt = "2026-12-28T00:00:00.000Z";
  player.editWords({ wordEdits: { 开户: { pinyin: "kāi hù", editedAt } } });
  await read("words", 18);
  expect(store.state.word).toEqual({ ...words[0], pinyin: "kāi hù" });
  player.editWords({
   meaningEdits: { "row-0": { wordId: "开户", meaning: "lập tài khoản", editedAt } },
  });
  expect(store.state.word).toEqual({ ...words[0], meaning: "lập tài khoản" });
  expect(mediaSession.metadata).toMatchObject({ title: "开户 kāihù", artist: "lập tài khoản" });

  await audio.end();
  player.editWords({});
  expect(store.state.word).toBeUndefined();
 });

 it("is skipped through word by word, and a recording by five seconds", async () => {
  const { player, store, audio, read } = await awaitPage("words", "a");
  await read("words", 18);
  player.skip(1);
  await audio.flush();
  expect(store.state).toMatchObject({ positionSec: 6, word: words[1] });
  await audio.sound(2);
  player.skip(-1);
  await audio.flush();
  expect(store.state).toMatchObject({ positionSec: 6, word: words[1] });
  await audio.sound(1);
  player.skip(-1);
  await audio.flush();
  expect(store.state).toMatchObject({ positionSec: 0, word: words[0] });
  player.skip(-1);
  expect(store.state.positionSec).toBe(0);
  // Faster than the browser reports where it is.
  player.skip(1);
  player.skip(1);
  expect(store.state.positionSec).toBe(12);
  player.skip(1);
  expect(store.state.positionSec).toBe(18);

  player.next();
  await audio.arrive();
  player.seekTo(20);
  player.skip(1);
  expect(audio.currentTime).toBe(25);
  player.skip(-1);
  expect(audio.currentTime).toBe(20);
 });

 it("is asked for before the track in front of it ends, and only the current one is kept", async () => {
  const { audio } = await playPage("a");
  const { listeningPlayer: player } = await import("./listening-player");
  player.playList(mixedList("a", "words-1", "words-2"));
  await audio.arrive(60);
  await audio.sound(10);
  expect([...readings.asked.keys()]).toEqual([]);
  await audio.sound(10);
  expect([...readings.asked.keys()]).toEqual(["words-1"]);
  readings.asked.get("words-1")?.resolve({ src: "blob:words-1", words });
  await audio.end();
  expect(readings.drop).toHaveBeenLastCalledWith("words-1");
  expect(audio.src).toBe("blob:words-1");
  expect(audio.loads.slice(-2)).toEqual(["silence", "blob:words-1"]);
 });

 it("is not asked for ahead of a new shuffled round, which nobody knows yet", async () => {
  const { player, audio } = await playPage("a");
  player.playList({ ...mixedList("a"), shuffle: true });
  player.updateList(mixedList("a", "words"));
  player.next();
  await audio.arrive();
  readings.asked.get("words")?.resolve({ src: "blob:words", words });
  await audio.arrive();
  readings.asked.clear();
  await audio.sound(30);
  expect(readings.asked.size).toBe(0);
 });

 it("is tried again and then left out when its words cannot be loaded", async () => {
  const { store, currentId, audio } = await awaitPage("words", "a");
  const fail = async () => {
   const reading = readings.asked.get("words");
   readings.asked.delete("words");
   reading?.reject(new Error("Voice pack 503"));
   await reading?.promise.catch(() => {});
   await audio.flush();
  };
  await fail();
  expect(currentId()).toBe("words");
  expect(store.state.status).toBe("loading");
  await fail();
  expect(currentId()).toBe("a");
  await audio.arrive();
  expect(store.state).toMatchObject({ status: "playing", hasError: false });
 });

 it("comes back at its place after a reload, and frees its file when the player is closed", async () => {
  const { audio, read } = await awaitPage("words", "a");
  await read("words", 18);
  await audio.sound(8);
  window.dispatchEvent(new Event("pagehide"));

  const { player, store } = await openPage();
  expect(store.state).toMatchObject({ status: "paused", positionSec: 8 });
  expect(store.state.word).toBeUndefined();
  player.toggle();
  readings.asked.get("words")?.resolve({ src: "blob:words", words });
  await audios[0].arrive(18);
  await audios[0].arrive(18);
  expect(audios[0].currentTime).toBe(8);
  expect(store.state).toMatchObject({ status: "playing", word: words[1] });
  player.close();
  expect(readings.drop).toHaveBeenLastCalledWith();
  expect(store.state.word).toBeUndefined();
 });
});
