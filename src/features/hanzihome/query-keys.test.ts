import { describe, expect, it } from "vitest";

import { hanzihomeQueryKeys } from "./query-keys";

describe("hanzihomeQueryKeys", () => {
 it("keeps catalog variants below the catalog root", () => {
  expect(hanzihomeQueryKeys.catalog(false)).toEqual([
   ...hanzihomeQueryKeys.catalogRoot,
   { includeLessons: false },
  ]);
 });

 it("finds the newest attempts of every screen of a learner below one key", () => {
  const ofLearner = hanzihomeQueryKeys.latestPracticeAttemptsForUser("learner-1");
  const ofScreen = hanzihomeQueryKeys.latestPracticeAttempts("learner-1", "exercise", ["lesson-1"]);
  expect(ofScreen.slice(0, ofLearner.length)).toEqual(ofLearner);
  expect(
   hanzihomeQueryKeys.queuedPracticeAttempts("learner-1").slice(0, ofLearner.length),
  ).not.toEqual(ofLearner);
 });
});
