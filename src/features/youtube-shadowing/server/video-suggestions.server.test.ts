import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/logger", () => ({
 logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { channelsForShadowingVideoTopic } from "../model/video-channel-catalog";

import {
 loadShadowingVideoSuggestions,
 ShadowingVideoSuggestionsError,
} from "./video-suggestions.server";

const OTHER_CHANNEL_ID = "UCilwQlk62k1z7aUEZPOB6yw";

function feedXml(channelId: string, videoId: string) {
 return `<feed><entry>
  <yt:videoId>${videoId}</yt:videoId>
  <yt:channelId>${channelId}</yt:channelId>
  <title>新闻直播间：航展第一天</title>
  <link rel="alternate" href="https://www.youtube.com/watch?v=${videoId}"/>
  <author><name>CCTV中文 - Official Channel</name></author>
  <published>2026-12-07T03:20:42+00:00</published>
 </entry></feed>`;
}

function requestedChannelId(input: Parameters<typeof fetch>[0]) {
 return new URL(String(input)).searchParams.get("channel_id") ?? "";
}

describe("loadShadowingVideoSuggestions", () => {
 const fetchMock = vi.fn<typeof fetch>();
 const [firstChannel, secondChannel] = channelsForShadowingVideoTopic("broadcast");
 const firstChannelId = firstChannel?.channelId ?? "";
 const secondChannelId = secondChannel?.channelId ?? "";

 beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
 });

 afterEach(() => {
  vi.unstubAllGlobals();
 });

 it("reads the shared-cache feed of every channel of the topic", async () => {
  fetchMock.mockImplementation(async (input) => {
   const channelId = requestedChannelId(input);
   return new Response(
    feedXml(channelId, channelId === firstChannelId ? "ceehOBmTz5k" : "Cs4rvgZKYO4"),
   );
  });

  const suggestions = await loadShadowingVideoSuggestions("broadcast");

  expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
   `https://www.youtube.com/feeds/videos.xml?channel_id=${firstChannelId}`,
   `https://www.youtube.com/feeds/videos.xml?channel_id=${secondChannelId}`,
  ]);
  expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ next: { revalidate: 1800 } });
  expect(suggestions.topic).toBe("broadcast");
  expect(suggestions.unavailableChannelCount).toBe(0);
  expect(suggestions.videos.map((video) => video.videoId).toSorted()).toEqual([
   "Cs4rvgZKYO4",
   "ceehOBmTz5k",
  ]);
 });

 it("keeps the channels that answered and counts the ones that did not", async () => {
  fetchMock.mockImplementation(async (input) => {
   const channelId = requestedChannelId(input);
   if (channelId === firstChannelId) return new Response("gone", { status: 404 });
   return new Response(feedXml(channelId, "Cs4rvgZKYO4"));
  });

  const suggestions = await loadShadowingVideoSuggestions("broadcast");

  expect(suggestions.unavailableChannelCount).toBe(1);
  expect(suggestions.videos.map((video) => video.videoId)).toEqual(["Cs4rvgZKYO4"]);
  expect(suggestions.videos.map((video) => video.channelTitle)).toEqual([secondChannel?.title]);
 });

 it("ignores entries that belong to another channel than the one requested", async () => {
  fetchMock.mockImplementation(async () => new Response(feedXml(OTHER_CHANNEL_ID, "Cs4rvgZKYO4")));

  const suggestions = await loadShadowingVideoSuggestions("broadcast");

  expect(suggestions.videos).toEqual([]);
  expect(suggestions.unavailableChannelCount).toBe(0);
 });

 it("fails when no channel feed can be loaded", async () => {
  fetchMock.mockRejectedValue(new Error("network down"));

  await expect(loadShadowingVideoSuggestions("broadcast")).rejects.toBeInstanceOf(
   ShadowingVideoSuggestionsError,
  );
 });
});
