import "server-only";

import { logger } from "@/lib/logger";

import {
 channelsForShadowingVideoTopic,
 type ShadowingVideoChannel,
} from "../model/video-channel-catalog";
import {
 shadowingVideoSuggestionsResponseSchema,
 type ShadowingVideoSuggestionsResponse,
 type ShadowingVideoTopic,
} from "../model/video-suggestions.schemas";
import {
 parseYoutubeChannelFeed,
 selectShadowingVideoSuggestions,
} from "../model/youtube-channel-feed";

const YOUTUBE_CHANNEL_FEED_URL = "https://www.youtube.com/feeds/videos.xml";
const FEED_TIMEOUT_MS = 8_000;
// A feed is public and identical for every learner, so one copy is shared for half an hour.
const FEED_REVALIDATE_SECONDS = 1_800;
const MAX_FEED_CHARACTERS = 400_000;

export class ShadowingVideoSuggestionsError extends Error {
 constructor() {
  super("No YouTube channel feed could be loaded");
  this.name = "VIDEO_FEEDS_UNAVAILABLE";
 }
}

async function fetchChannelFeed(channel: ShadowingVideoChannel) {
 const url = new URL(YOUTUBE_CHANNEL_FEED_URL);
 url.searchParams.set("channel_id", channel.channelId);

 const response = await fetch(url, {
  next: { revalidate: FEED_REVALIDATE_SECONDS },
  signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
 });
 if (!response.ok) throw new Error(`YouTube feed responded with status ${response.status}`);

 const xml = await response.text();
 // The catalog title is the short name shown to the learner; a feed's own author name
 // often carries a slogan or a second language.
 return parseYoutubeChannelFeed(xml.slice(0, MAX_FEED_CHARACTERS))
  .filter((entry) => entry.channelId === channel.channelId)
  .map((entry) => ({ ...entry, channelTitle: channel.title }));
}

export async function loadShadowingVideoSuggestions(
 topic: ShadowingVideoTopic,
): Promise<ShadowingVideoSuggestionsResponse> {
 const channels = channelsForShadowingVideoTopic(topic);
 const results = await Promise.allSettled(channels.map((channel) => fetchChannelFeed(channel)));
 const feeds = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
 const unavailableChannelCount = results.length - feeds.length;

 if (unavailableChannelCount > 0) {
  logger.warn("YouTube channel feeds unavailable", { topic, unavailableChannelCount });
 }
 if (feeds.length === 0) throw new ShadowingVideoSuggestionsError();

 return shadowingVideoSuggestionsResponseSchema.parse({
  topic,
  videos: selectShadowingVideoSuggestions(feeds),
  unavailableChannelCount,
 });
}
