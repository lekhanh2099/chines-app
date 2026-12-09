import { describe, expect, it } from "vitest";

import {
 HOST_COMPETITION_VIDEOS,
 hostCompetitionStageSchema,
 hostCompetitionVideosForStage,
} from "./video-collections";
import { youtubeVideoIdSchema } from "./youtube-transcript.schemas";

describe("host competition collection", () => {
 it("lists each video once with a valid id, a title and a length", () => {
  const ids = HOST_COMPETITION_VIDEOS.map((video) => video.videoId);
  expect(new Set(ids).size).toBe(ids.length);
  for (const video of HOST_COMPETITION_VIDEOS) {
   expect(youtubeVideoIdSchema.safeParse(video.videoId).success).toBe(true);
   expect(video.title.trim()).toBe(video.title);
   expect(video.title.length).toBeGreaterThan(0);
   expect(video.durationSeconds).toBeGreaterThan(0);
  }
 });

 it("has videos in every round and assigns each video to exactly one", () => {
  const perStage = hostCompetitionStageSchema.options.map(
   (stage) => hostCompetitionVideosForStage(stage).length,
  );
  expect(perStage.every((count) => count > 0)).toBe(true);
  expect(perStage.reduce((total, count) => total + count, 0)).toBe(HOST_COMPETITION_VIDEOS.length);
 });
});
