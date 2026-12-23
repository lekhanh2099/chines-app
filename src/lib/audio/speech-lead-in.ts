/**
 * Silence in front of a spoken clip on phones. A phone powers its audio output down shortly after the
 * last sound, and headphones (Bluetooth most of all) need a few hundred milliseconds to wake up, which
 * swallows the first syllable of a one-second vocabulary clip. The silence is part of the clip itself,
 * so the output wakes up during it.
 */

const SAMPLE_RATE = 48_000;
const WAV_HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;
/** The output has been quiet long enough to be powered down. */
const COLD_LEAD_IN_SECONDS = 0.6;
/** Another clip just played, so the output is still awake. */
const WARM_LEAD_IN_SECONDS = 0.25;
/** Android powers an idle output down after about 3 seconds. */
const OUTPUT_AWAKE_MS = 2_000;

export type SpeechClip = {
 readonly blob: Blob;
 /** Silence at the start of `blob`, in seconds of the clip's own timeline. */
 readonly leadInSeconds: number;
};

let outputActiveAt = Number.NEGATIVE_INFINITY;

/**
 * Call when a clip stops sounding, so that a clip right after it gets the shorter silence. A clip cut
 * off after `playedSeconds`, still within the wake-up time, does not count.
 */
export function markSpeechOutputActive(playedSeconds = COLD_LEAD_IN_SECONDS) {
 if (playedSeconds >= COLD_LEAD_IN_SECONDS) outputActiveAt = performance.now();
}

function leadInSeconds() {
 return performance.now() - outputActiveAt < OUTPUT_AWAKE_MS
  ? WARM_LEAD_IN_SECONDS
  : COLD_LEAD_IN_SECONDS;
}

function needsLeadIn() {
 return (
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  typeof OfflineAudioContext !== "undefined" &&
  window.matchMedia("(pointer: coarse)").matches
 );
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
 * `blob` with silence in front on a touch device, unchanged elsewhere and when it cannot be decoded.
 * Speech clips are mono, so only the first channel is kept.
 */
export async function withSpeechLeadIn(blob: Blob): Promise<SpeechClip> {
 if (!needsLeadIn()) return { blob, leadInSeconds: 0 };
 try {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  const seconds = leadInSeconds();
  const wav = encodeWavWithLeadIn(
   decoded.getChannelData(0),
   decoded.sampleRate,
   Math.round(seconds * decoded.sampleRate),
  );
  return { blob: new Blob([wav], { type: "audio/wav" }), leadInSeconds: seconds };
 } catch {
  return { blob, leadInSeconds: 0 };
 }
}
