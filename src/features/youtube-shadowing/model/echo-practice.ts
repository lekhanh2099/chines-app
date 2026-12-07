import { z } from "zod";

export const echoRatingSchema = z.enum(["again", "ok", "good"]);
export type EchoRating = z.infer<typeof echoRatingSchema>;

/** The next thing the learner should do with the current sentence. */
export const echoStepSchema = z.enum(["listen", "speak", "compare", "rate"]);
export type EchoStep = z.infer<typeof echoStepSchema>;

export const echoPaceSchema = z.enum(["matched", "slower", "faster"]);
export type EchoPace = z.infer<typeof echoPaceSchema>;

type EchoSentenceActivity = {
 heardModel: boolean;
 hasRecording: boolean;
 comparedRecording: boolean;
};

export function resolveEchoStep(activity: EchoSentenceActivity): EchoStep {
 if (!activity.heardModel) return echoStepSchema.enum.listen;
 if (!activity.hasRecording) return echoStepSchema.enum.speak;
 if (!activity.comparedRecording) return echoStepSchema.enum.compare;
 return echoStepSchema.enum.rate;
}

const PACE_TOLERANCE_RATIO = 0.12;
const PACE_TOLERANCE_SECONDS = 0.35;

/** Compares the learner's speaking time with the model's; small differences count as matched. */
export function compareEchoPace(modelSeconds: number, learnerSeconds: number) {
 const differenceSeconds = learnerSeconds - modelSeconds;
 const tolerance = Math.max(PACE_TOLERANCE_SECONDS, modelSeconds * PACE_TOLERANCE_RATIO);
 const pace =
  Math.abs(differenceSeconds) <= tolerance
   ? echoPaceSchema.enum.matched
   : differenceSeconds > 0
     ? echoPaceSchema.enum.slower
     : echoPaceSchema.enum.faster;
 return { pace, differenceSeconds: Math.abs(differenceSeconds) };
}

export function clampSentenceIndex(index: number, total: number) {
 if (total <= 0) return 0;
 return Math.min(total - 1, Math.max(0, index));
}

const MIN_RECORDING_SECONDS = 4;
const MAX_RECORDING_SECONDS = 45;
const RECORDING_LENGTH_FACTOR = 2;

/** A take stops by itself after twice the sentence's length, so a forgotten mic does not run on. */
export function echoRecordingLimitSeconds(modelSeconds: number) {
 if (modelSeconds <= 0) return MAX_RECORDING_SECONDS;
 return Math.min(
  MAX_RECORDING_SECONDS,
  Math.max(MIN_RECORDING_SECONDS, modelSeconds * RECORDING_LENGTH_FACTOR),
 );
}
