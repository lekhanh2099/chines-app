import { describe, expect, it } from "vitest";

import { parseYoutubeChannelFeed, selectShadowingVideoSuggestions } from "./youtube-channel-feed";

const CHANNEL_A = "UCcLK3j-XWdGBnt5bR9NJHaQ";
const CHANNEL_B = "UC2cRwTuSWxxEtrRnT4lrlQA";

function feedEntry(input: {
 videoId: string;
 title: string;
 published: string;
 channelId?: string;
 path?: string;
}) {
 const channelId = input.channelId ?? CHANNEL_A;
 const href = `https://www.youtube.com/${input.path ?? "watch?v="}${input.videoId}`;
 return `<entry>
  <id>yt:video:${input.videoId}</id>
  <yt:videoId>${input.videoId}</yt:videoId>
  <yt:channelId>${channelId}</yt:channelId>
  <title>${input.title}</title>
  <link rel="alternate" href="${href}"/>
  <author>
   <name>CCTV中国中央电视台</name>
   <uri>https://www.youtube.com/channel/${channelId}</uri>
  </author>
  <published>${input.published}</published>
  <media:group>
   <media:title>media ${input.title}</media:title>
  </media:group>
 </entry>`;
}

function feed(...entries: string[]) {
 return `<?xml version="1.0" encoding="UTF-8"?><feed><title>channel</title>${entries.join("")}</feed>`;
}

function videoId(index: number, prefix = "a") {
 return `${prefix}${String(index).padStart(10, "0")}`;
}

describe("parseYoutubeChannelFeed", () => {
 it("reads the fields of each entry and normalizes text and dates", () => {
  const entries = parseYoutubeChannelFeed(
   feed(
    feedEntry({
     videoId: "HFoJCzKuyIM",
     title: "影视飓风1800万粉丝Q&amp;A！&#x4E2D;&#25991;",
     published: "2026-11-12T08:00:05+00:00",
    }),
   ),
  );

  expect(entries).toEqual([
   {
    videoId: "HFoJCzKuyIM",
    title: "影视飓风1800万粉丝Q&A！中文",
    channelId: CHANNEL_A,
    channelTitle: "CCTV中国中央电视台",
    publishedAt: "2026-11-12T08:00:05.000Z",
    isShort: false,
   },
  ]);
 });

 it("marks Shorts by their link", () => {
  const entries = parseYoutubeChannelFeed(
   feed(
    feedEntry({
     videoId: "i_MMz0TWaog",
     title: "大雪节气氛围感拉满",
     published: "2026-12-07T03:20:42+00:00",
     path: "shorts/",
    }),
   ),
  );

  expect(entries.map((entry) => entry.isShort)).toEqual([true]);
 });

 it("drops entries with a missing id, an invalid date or an invalid entity", () => {
  const entries = parseYoutubeChannelFeed(
   feed(
    feedEntry({ videoId: "short", title: "新闻直播间", published: "2026-12-07T03:20:42+00:00" }),
    feedEntry({ videoId: "ceehOBmTz5k", title: "新闻直播间", published: "not a date" }),
    feedEntry({
     videoId: "Cs4rvgZKYO4",
     title: "&#99999999999;",
     published: "2026-12-07T03:20:42+00:00",
    }),
    "<entry><title>no fields</title></entry>",
   ),
  );

  expect(entries).toEqual([]);
 });
});

describe("selectShadowingVideoSuggestions", () => {
 it("skips Shorts and titles that are not Chinese", () => {
  const entries = parseYoutubeChannelFeed(
   feed(
    feedEntry({
     videoId: videoId(1),
     title: "天问二号探测器成功采样",
     published: "2026-12-06T00:00:00Z",
     path: "shorts/",
    }),
    feedEntry({
     videoId: videoId(2),
     title: "Why Real-World Physical AI Is Hard",
     published: "2026-12-05T00:00:00Z",
    }),
    feedEntry({
     videoId: videoId(3),
     title: "探访光刻机巨头ASML",
     published: "2026-12-04T00:00:00Z",
    }),
   ),
  );

  expect(selectShadowingVideoSuggestions([entries]).map((video) => video.videoId)).toEqual([
   videoId(3),
  ]);
 });

 it("lets channels take turns, newest upload first, three videos per channel", () => {
  const busyChannel = parseYoutubeChannelFeed(
   feed(
    ...[1, 2, 3, 4, 5].map((day) =>
     feedEntry({
      videoId: videoId(day, "a"),
      title: `新闻直播间第${day}期`,
      published: `2026-12-0${day}T00:00:00Z`,
     }),
    ),
   ),
  );
  const quietChannel = parseYoutubeChannelFeed(
   feed(
    feedEntry({
     videoId: videoId(1, "b"),
     title: "芯片良率为什么难",
     published: "2026-11-01T00:00:00Z",
     channelId: CHANNEL_B,
    }),
   ),
  );

  const selected = selectShadowingVideoSuggestions([quietChannel, busyChannel]);

  expect(selected.map((video) => video.videoId)).toEqual([
   videoId(5, "a"),
   videoId(1, "b"),
   videoId(4, "a"),
   videoId(3, "a"),
  ]);
  expect(selected[0]).not.toHaveProperty("isShort");
 });

 it("returns at most nine videos and never the same video twice", () => {
  const feeds = ["a", "b", "c", "d"].map((prefix) =>
   parseYoutubeChannelFeed(
    feed(
     ...[1, 2, 3].map((day) =>
      feedEntry({
       videoId: videoId(day, prefix),
       title: `人工智能新闻第${day}期`,
       published: `2026-12-0${day}T00:00:00Z`,
      }),
     ),
    ),
   ),
  );
  const [firstFeed = []] = feeds;

  const selected = selectShadowingVideoSuggestions([...feeds, firstFeed]);

  expect(selected).toHaveLength(9);
  expect(new Set(selected.map((video) => video.videoId)).size).toBe(9);
 });
});
