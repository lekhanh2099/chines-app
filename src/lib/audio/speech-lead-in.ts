import { hasCoarsePointer } from "@/hooks/useCoarsePointer";

/**
 * Keeps the first syllable of spoken clips on phones. Headphones on a phone (USB-C and Bluetooth) go to
 * sleep a few seconds after the last sound and swallow the start of the next one, so a word that follows a
 * pause for typing loses its first syllable. While the learner is studying, a tone too low to hear keeps
 * the output awake, and clips play through that same running output instead of opening their own. A clip
 * that starts before the output is awake gets silence in front for the time missing.
 */

const SAMPLE_RATE = 48_000;
const WAV_HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;
/** Longest an output takes to wake up. */
const WAKE_UP_SECONDS = 1;
/** How long after the last clip the output is kept awake, long enough to type an answer. */
const KEEP_AWAKE_MS = 60_000;
/**
 * A tone at the bottom of hearing, about -34 dBFS: far too quiet to hear at 20 Hz, but well above the level
 * that headphones may take for silence. Noise at -80 dBFS did not save the first syllable on USB-C ones.
 */
const KEEP_AWAKE_HZ = 20;
const KEEP_AWAKE_LEVEL = 0.02;
/** The tone starts and stops gradually, because a sudden step is a click. */
const TONE_FADE_SECONDS = 0.05;
const TONE_FADED_MS = 500;
/** A running output reports its position many times a second; an older report means it stopped. */
const STALLED_OUTPUT_MS = 1_000;

export type SpeechClip = {
 readonly blob: Blob;
 /** Silence at the start of `blob`, in seconds of the clip's own timeline. */
 readonly leadInSeconds: number;
};

type Keeper = { readonly context: AudioContext; readonly toneLevel: AudioParam };

let keeper: Keeper | null = null;
let awakeSince: number | null = null;
let sleepTimer: ReturnType<typeof setTimeout> | undefined;
let routedClip: HTMLAudioElement | null = null;

function sleepingOutputCutsSpeech() {
 return (
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  typeof AudioContext !== "undefined" &&
  hasCoarsePointer()
 );
}

function fadeTone({ context, toneLevel }: Keeper, level: number) {
 toneLevel.setTargetAtTime(level, context.currentTime, TONE_FADE_SECONDS);
}

/** Suspended rather than closed, so that a clip paused for longer can still go on. */
function letSpeechOutputSleep() {
 if (routedClip && !routedClip.paused) {
  sleepTimer = setTimeout(letSpeechOutputSleep, KEEP_AWAKE_MS);
  return;
 }
 const sleeper = keeper;
 if (!sleeper) return;
 fadeTone(sleeper, 0);
 sleepTimer = setTimeout(() => {
  awakeSince = null;
  void sleeper.context.suspend().catch(() => undefined);
 }, TONE_FADED_MS);
}

function startKeeper(): Keeper {
 const context = new AudioContext({ latencyHint: "playback" });
 context.onstatechange = () => {
  if (keeper?.context !== context) return;
  awakeSince = context.state === "running" ? performance.now() : null;
 };
 const tone = context.createOscillator();
 tone.frequency.value = KEEP_AWAKE_HZ;
 const gain = context.createGain();
 gain.gain.value = 0;
 tone.connect(gain).connect(context.destination);
 tone.start();
 return { context, toneLevel: gain.gain };
}

function outputStalled(context: AudioContext) {
 const { performanceTime = 0 } = context.getOutputTimestamp();
 return performance.now() - performanceTime > STALLED_OUTPUT_MS;
}

/** Drops an output that says it runs but no longer plays, as a clip sent through it would never end. */
function dropStalledKeeper() {
 if (!keeper || awakeSince === null) return;
 if (performance.now() - awakeSince < STALLED_OUTPUT_MS || !outputStalled(keeper.context)) return;
 void keeper.context.close().catch(() => undefined);
 keeper = null;
 awakeSince = null;
}

/**
 * Wakes the phone's audio output and keeps it awake for a while. Call as soon as speech is asked for, so
 * the output wakes up while the clip loads. Does nothing on a computer.
 */
export function wakeSpeechOutput() {
 if (!sleepingOutputCutsSpeech()) return;
 clearTimeout(sleepTimer);
 sleepTimer = setTimeout(letSpeechOutputSleep, KEEP_AWAKE_MS);
 try {
  dropStalledKeeper();
  keeper ??= startKeeper();
  if (awakeSince === null) void keeper.context.resume().catch(() => undefined);
  fadeTone(keeper, KEEP_AWAKE_LEVEL);
 } catch {
  // Without the keeper every clip gets the full silence.
 }
}

function missingWakeUpSeconds() {
 if (awakeSince === null) return WAKE_UP_SECONDS;
 return Math.max(0, WAKE_UP_SECONDS - (performance.now() - awakeSince) / 1000);
}

/**
 * Sends `audio` through the output that is already awake, so that playing it does not open a new one. Call
 * right before `play()`. Android only: iPhones silence sound sent this way when the ring switch is off.
 */
export function playThroughAwakeOutput(audio: HTMLAudioElement) {
 if (!keeper || awakeSince === null || !/android/iu.test(navigator.userAgent)) return;
 const { context } = keeper;
 if (outputStalled(context)) return;
 context.createMediaElementSource(audio).connect(context.destination);
 routedClip = audio;
 // A clip resumed after a long pause finds the output asleep.
 audio.addEventListener("play", wakeSpeechOutput);
}

/** A 16-bit mono WAV holding `samples` after `leadInSamples` of silence. */
export function encodeWavWithLeadIn(
 samples: Float32Array,
 sampleRate: number,
 leadInSamples: number,
): ArrayBuffer {
 const dataBytes = (leadInSamples + samples.length) * BYTES_PER_SAMPLE;
 const buffer = new ArrayBuffer(WAV_HEADER_BYTES + dataBytes);
 const view = new DataView(buffer);
 const writeTag = (offset: number, tag: string) => {
  for (let index = 0; index < tag.length; index += 1) {
   view.setUint8(offset + index, tag.charCodeAt(index));
  }
 };
 writeTag(0, "RIFF");
 view.setUint32(4, WAV_HEADER_BYTES - 8 + dataBytes, true);
 writeTag(8, "WAVE");
 writeTag(12, "fmt ");
 view.setUint32(16, 16, true);
 view.setUint16(20, 1, true);
 view.setUint16(22, 1, true);
 view.setUint32(24, sampleRate, true);
 view.setUint32(28, sampleRate * BYTES_PER_SAMPLE, true);
 view.setUint16(32, BYTES_PER_SAMPLE, true);
 view.setUint16(34, BYTES_PER_SAMPLE * 8, true);
 writeTag(36, "data");
 view.setUint32(40, dataBytes, true);
 let offset = WAV_HEADER_BYTES + leadInSamples * BYTES_PER_SAMPLE;
 for (const sample of samples) {
  view.setInt16(offset, Math.round(Math.max(-1, Math.min(1, sample)) * 0x7fff), true);
  offset += BYTES_PER_SAMPLE;
 }
 return buffer;
}

/**
 * `blob` with silence in front while a phone's output is still waking up, otherwise unchanged; also
 * unchanged when it cannot be decoded. Speech clips are mono, so only the first channel is kept.
 */
export async function withSpeechLeadIn(blob: Blob): Promise<SpeechClip> {
 if (!sleepingOutputCutsSpeech() || missingWakeUpSeconds() === 0) return { blob, leadInSeconds: 0 };
 try {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  const leadInSamples = Math.round(missingWakeUpSeconds() * decoded.sampleRate);
  const wav = encodeWavWithLeadIn(decoded.getChannelData(0), decoded.sampleRate, leadInSamples);
  return {
   blob: new Blob([wav], { type: "audio/wav" }),
   leadInSeconds: leadInSamples / decoded.sampleRate,
  };
 } catch {
  return { blob, leadInSeconds: 0 };
 }
}
