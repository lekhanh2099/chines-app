/**
 * Reduces PCM samples to one peak per bar, scaled so the loudest bar is 1.
 * Silence stays at 0, which is what makes pauses visible in a take.
 */
export function computeWaveformPeaks(samples: Float32Array, barCount: number): number[] {
 if (barCount <= 0) return [];
 if (samples.length === 0) return Array.from({ length: barCount }, () => 0);

 const samplesPerBar = samples.length / barCount;
 const peaks = Array.from({ length: barCount }, (_unused, barIndex) => {
  const start = Math.floor(barIndex * samplesPerBar);
  const end = Math.max(start + 1, Math.floor((barIndex + 1) * samplesPerBar));
  let peak = 0;
  for (let index = start; index < end && index < samples.length; index += 1) {
   peak = Math.max(peak, Math.abs(samples[index] ?? 0));
  }
  return peak;
 });

 const loudest = Math.max(...peaks);
 if (loudest === 0) return peaks;
 return peaks.map((peak) => peak / loudest);
}

// A sample counts as speech once it reaches this share of the take's loudest sample.
const SPEECH_LEVEL_RATIO = 0.12;
// Below this absolute level the whole take is treated as silence (room noise only).
const MIN_SPEECH_LEVEL = 0.02;

/**
 * Finds where speech starts and ends in a take, so the silence before the learner
 * starts and after they finish does not count as speaking time.
 */
export function measureSpeechSpan(samples: Float32Array, sampleRate: number) {
 const silent = { startSeconds: 0, endSeconds: 0, durationSeconds: 0 };
 if (samples.length === 0 || sampleRate <= 0) return silent;

 let loudest = 0;
 for (const sample of samples) loudest = Math.max(loudest, Math.abs(sample));
 if (loudest < MIN_SPEECH_LEVEL) return silent;

 const threshold = loudest * SPEECH_LEVEL_RATIO;
 const first = samples.findIndex((sample) => Math.abs(sample) >= threshold);
 const last = samples.findLastIndex((sample) => Math.abs(sample) >= threshold);
 const startSeconds = first / sampleRate;
 const endSeconds = (last + 1) / sampleRate;
 return { startSeconds, endSeconds, durationSeconds: endSeconds - startSeconds };
}
