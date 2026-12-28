import { z } from "zod";

import {
 textbookLessonSchema,
 type LessonWord,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { loadVoicePackClip, voicePackClipUrl } from "@/lib/audio/voice-pack";
import { versionedContentUrl } from "@/lib/content-version";

import type { ListeningTrack } from "../model/listening-track.schemas";
import { spokenTexts, vocabReading } from "../model/vocab-reading";

/** A word and where its reading starts. */
export type SpokenWord = LessonWord & {
 /** Its place among the words of the recording, from 1. */
 number: number;
 startSec: number;
};

/**
 * The words of a lesson read out in one file, so that nothing has to happen between two words. They
 * are as the lesson has them: the voice pack does not know what a learner wrote instead.
 */
type VocabRecording = {
 src: string;
 words: readonly SpokenWord[];
};

/**
 * Every clip of the voice pack is encoded alike (`scripts/voice-pack/generate-voice-pack.py`): MP3,
 * mono, 24 kHz, 48 kbps. A tag and a frame that describes the file come first, then frames of 144
 * bytes. The first one needs none before it, so clips can follow each other in one file, with empty
 * frames between them as pauses.
 */
const CLIP_HEAD_BYTES = 236;
const FRAME_BYTES = 144;
const FRAME_HEADER = [0xff, 0xf3, 0x64, 0xc4];
const BYTES_PER_SEC = 6_000;
const mp3 = { type: "audio/mpeg" };

/**
 * Each word has two clips. A clip that the CDN does not know costs the storage server a database
 * connection, and with a hundred clips at a time it starts to refuse some.
 */
const PARALLEL_WORDS = 24;

const lessonWordsSchema = z.object({
 lesson: textbookLessonSchema.pick({ vocab: true }),
});

function silence(seconds: number) {
 const frameCount = Math.round((seconds * BYTES_PER_SEC) / FRAME_BYTES);
 const frames = new Uint8Array(frameCount * FRAME_BYTES);
 for (let start = 0; start < frames.length; start += FRAME_BYTES) frames.set(FRAME_HEADER, start);
 return frames;
}

const silentClip: { src?: string } = {};

/**
 * A clip without a sound, for the player to repeat until the words of a track are there. Android
 * takes five seconds or less for a passing sound, which gets no media keys and no notification.
 */
export function silentClipSrc() {
 silentClip.src ??= URL.createObjectURL(new Blob([silence(10)], mp3));
 return silentClip.src;
}

async function fetchWords(src: string, signal: AbortSignal) {
 const response = await fetch(versionedContentUrl(src), { signal });
 if (!response.ok) throw new Error(`Words of a lesson failed with status ${response.status}`);
 return lessonWordsSchema.parse(await response.json()).lesson.vocab;
}

/** The sound of a text; empty when the voice pack does not have it. */
async function loadFrames(text: string, voice: string, signal: AbortSignal) {
 const url = await voicePackClipUrl(text, voice);
 if (!url) return new Blob();
 const frames = (await loadVoicePackClip(url, signal)).slice(CLIP_HEAD_BYTES);
 if (frames.size === 0 || frames.size % FRAME_BYTES !== 0) {
  throw new Error(`Encoded in another way than the rest of the voice pack: ${url}`);
 }
 return frames;
}

/** Both voices of a word in the order of `vocabReading`; empty without its Chinese one. */
async function readWord(word: LessonWord, signal: AbortSignal) {
 const texts = spokenTexts(word);
 const [zh, vi] = await Promise.all([
  loadFrames(texts.zh, "zh", signal),
  loadFrames(texts.vi, "vi", signal),
 ]);
 if (zh.size === 0) return zh;
 const clips = { zh, vi };
 return new Blob(
  vocabReading.flatMap(({ voice, pauseSec }) =>
   clips[voice].size > 0 ? [clips[voice], silence(pauseSec)] : [],
  ),
 );
}

async function readWords(words: readonly LessonWord[], signal: AbortSignal) {
 const readings: Blob[] = [];
 const queue = words.entries();
 const work = async () => {
  for (const [index, word] of queue) readings[index] = await readWord(word, signal);
 };
 await Promise.all(Array.from({ length: PARALLEL_WORDS }, work));
 return readings;
}

async function readLesson(src: string, signal: AbortSignal): Promise<VocabRecording> {
 const lessonWords = await fetchWords(src, signal);
 const readings = await readWords(lessonWords, signal);
 const words: SpokenWord[] = [];
 let size = 0;
 for (const [index, reading] of readings.entries()) {
  if (reading.size === 0) continue;
  words.push({
   ...lessonWords[index],
   number: words.length + 1,
   startSec: size / BYTES_PER_SEC,
  });
  size += reading.size;
 }
 // Also when the list of clips could not be loaded: then the voice pack seems to have none.
 if (words.length === 0) throw new Error("The voice pack has no word of this lesson");
 return { src: URL.createObjectURL(new Blob(readings, mp3)), words };
}

const recordings = new Map<string, { recording: Promise<VocabRecording>; stop: () => void }>();

/** The recording of a `vocab` track, made once until it is dropped, and again after a failure. */
export function vocabRecording({ id, src }: Pick<ListeningTrack, "id" | "src">) {
 const known = recordings.get(id);
 if (known) return known.recording;
 const request = new AbortController();
 const recording = readLesson(src, request.signal);
 const entry = { recording, stop: () => request.abort() };
 recordings.set(id, entry);
 recording.catch(() => {
  // The clips that did load are stored, so another try only needs the rest.
  entry.stop();
  if (recordings.get(id) === entry) recordings.delete(id);
 });
 return recording;
}

/** Frees every recording but one, also those that are still being made. */
export function dropVocabRecordings(exceptId = "") {
 for (const [id, { recording, stop }] of recordings) {
  if (id === exceptId) continue;
  recordings.delete(id);
  stop();
  recording.then(
   ({ src }) => URL.revokeObjectURL(src),
   () => {},
  );
 }
}
