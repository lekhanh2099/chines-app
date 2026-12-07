import { describe, expect, it } from "vitest";

import { SHADOWING_VIDEO_CHANNELS, channelsForShadowingVideoTopic } from "./video-channel-catalog";
import { shadowingVideoTopicSchema, youtubeChannelIdSchema } from "./video-suggestions.schemas";

describe("shadowing video channel catalog", () => {
 it("lists each channel once, with a well-formed channel ID and at least one topic", () => {
  const channelIds = SHADOWING_VIDEO_CHANNELS.map((channel) => channel.channelId);

  expect(new Set(channelIds).size).toBe(channelIds.length);
  for (const channel of SHADOWING_VIDEO_CHANNELS) {
   expect(youtubeChannelIdSchema.safeParse(channel.channelId).success).toBe(true);
   expect(channel.topics.length).toBeGreaterThan(0);
  }
 });

 it("offers at least two channels for every topic", () => {
  for (const topic of shadowingVideoTopicSchema.options) {
   expect(channelsForShadowingVideoTopic(topic).length).toBeGreaterThanOrEqual(2);
  }
 });
});
