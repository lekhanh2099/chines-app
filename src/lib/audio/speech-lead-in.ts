import { hasCoarsePointer } from "@/hooks/useCoarsePointer";

/**
 * Keeps the first syllable of spoken clips on phones. Headphones on a phone (USB-C and Bluetooth) go to
 * sleep a few seconds after the last sound and swallow the start of the next one, so a word that follows a
 * pause for typing loses its first syllable. While the learner is studying, an inaudible noise keeps the
 * output awake; a clip that starts before the output is awake gets silence in front for the time missing.
 */

const SAMPLE_RATE = 48_000;
const WAV_HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;
/** Longest an output takes to wake up. */
const WAKE_UP_SECONDS = 1;
/** How long after the last clip the output is kept awake, long enough to type an answer. */
const KEEP_AWAKE_MS = 60_000;
/** About -80 dBFS: inaudible, but not the digital silence that lets an output go to sleep. */
const KEEP_AWAKE_LEVEL = 0.0001;

export type SpeechClip = {
 readonly blob: Blob;
 /** Silence at the start of `blob`, in seconds of the clip's own timeline. */
 readonly leadInSeconds: number;
};

let keeper: AudioContext | null = null;
let awakeSince: number | null = null;
let sleepTimer: ReturnType<typeof setTimeout> | undefined;

function sleepingOutputCutsSpeech() {
 return (
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  typeof AudioContext !== "undefined" &&
  hasCoarsePointer()
 );
}

function letSpeechOutputSleep() {
 const context = keeper;
 keeper = null;
 awakeSince = null;
 void context?.close().catch(() => undefined);
}

function startKeeper() {
 const context = new AudioContext({ latencyHint: "playback" });
 context.onstatechange = () => {
  if (keeper !== context) return;
  awakeSince = context.state === "running" ? performance.now() : null;
 };
 const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
 const samples = noise.getChannelData(0);
 for (let index = 0; index < samples.length; index += 1) {
  samples[index] = (Math.random() * 2 - 1) * KEEP_AWAKE_LEVEL;
 }
 const source = context.createBufferSource();
 source.buffer = noise;
 source.loop = true;
 source.connect(context.destination);
 source.start();
 return context;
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
  keeper ??= startKeeper();
  if (keeper.state !== "running") void keeper.resume().catch(() => undefined);
 } catch {
  // Without the keeper every clip gets the full silence.
 }
}

function missingWakeUpSeconds() {
 if (awakeSince === null) return WAKE_UP_SECONDS;
 return Math.max(0, WAKE_UP_SECONDS - (performance.now() - awakeSince) / 1000);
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
