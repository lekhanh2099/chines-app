import { z } from "zod";

import {
 MAX_SHADOWING_VIDEO_SUGGESTIONS,
 MAX_SHADOWING_VIDEO_SUGGESTIONS_PER_CHANNEL,
 shadowingVideoSuggestionSchema,
 type ShadowingVideoSuggestion,
} from "./video-suggestions.schemas";

const MAX_FEED_ENTRIES = 30;
const MIN_HAN_TITLE_CHARACTERS = 4;
const MAX_UNICODE_CODE_POINT = 0x10ffff;
const hanPattern = /[㐀-鿿]/gu;

const XML_NAMED_ENTITIES: Readonly<Record<string, string>> = {
 amp: "&",
 apos: "'",
 gt: ">",
 lt: "<",
 quot: '"',
};

// External YouTube Atom feed boundary: an entry that misses a field is dropped.
const youtubeChannelFeedEntrySchema = shadowingVideoSuggestionSchema.extend({
 isShort: z.boolean(),
});

export type YoutubeChannelFeedEntry = z.infer<typeof youtubeChannelFeedEntrySchema>;

function codePointText(codePoint: number) {
 const isValid =
  Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= MAX_UNICODE_CODE_POINT;
 return isValid ? String.fromCodePoint(codePoint) : "";
}

function decodeXmlText(value: string) {
 return value
  .replace(/&#(\d+);/gu, (_match, code: string) => codePointText(Number(code)))
  .replace(/&#x([0-9a-f]+);/giu, (_match, code: string) => codePointText(Number.parseInt(code, 16)))
  .replace(
   /&([a-z]+);/giu,
   (match, name: string) => XML_NAMED_ENTITIES[name.toLowerCase()] ?? match,
  )
  .trim();
}

function elementText(fragment: string, tagName: string) {
 const expression = new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`, "u");
 return decodeXmlText(expression.exec(fragment)?.[1] ?? "");
}

function isoDateTime(value: string) {
 const parsed = new Date(value);
 return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

export function parseYoutubeChannelFeed(xml: string): YoutubeChannelFeedEntry[] {
 return Array.from(xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gu))
  .slice(0, MAX_FEED_ENTRIES)
  .flatMap((match) => {
   const entry = match[1] ?? "";
   const parsed = youtubeChannelFeedEntrySchema.safeParse({
    videoId: elementText(entry, "yt:videoId"),
    title: elementText(entry, "title"),
    channelId: elementText(entry, "yt:channelId"),
    channelTitle: elementText(entry, "name"),
    publishedAt: isoDateTime(elementText(entry, "published")),
    isShort: /<link\b[^>]*href="[^"]*\/shorts\//u.test(entry),
   });
   return parsed.success ? [parsed.data] : [];
  });
}

// Shorts are mostly music or captions over footage, and a title without Chinese usually
// marks a video that is not spoken in Mandarin: neither gives sentences to shadow.
function isShadowableFeedEntry(entry: YoutubeChannelFeedEntry) {
 return !entry.isShort && (entry.title.match(hanPattern)?.length ?? 0) >= MIN_HAN_TITLE_CHARACTERS;
}

function newestFirst(left: YoutubeChannelFeedEntry, right: YoutubeChannelFeedEntry) {
 return right.publishedAt.localeCompare(left.publishedAt);
}

/**
 * Picks suggestions from one feed per channel. Channels take turns, newest upload first, so a
 * channel that uploads many times a day cannot fill the whole list.
 */
export function selectShadowingVideoSuggestions(
 feeds: readonly (readonly YoutubeChannelFeedEntry[])[],
): ShadowingVideoSuggestion[] {
 const queues = feeds
  .map((entries) =>
   entries
    .filter(isShadowableFeedEntry)
    .toSorted(newestFirst)
    .slice(0, MAX_SHADOWING_VIDEO_SUGGESTIONS_PER_CHANNEL),
  )
  .filter((queue) => queue.length > 0)
  .toSorted((left, right) =>
   (right[0]?.publishedAt ?? "").localeCompare(left[0]?.publishedAt ?? ""),
  );

 const seenVideoIds = new Set<string>();
 const selected: ShadowingVideoSuggestion[] = [];

 for (let round = 0; round < MAX_SHADOWING_VIDEO_SUGGESTIONS_PER_CHANNEL; round += 1) {
  for (const queue of queues) {
   const entry = queue[round];
   if (!entry || seenVideoIds.has(entry.videoId)) continue;
   if (selected.length === MAX_SHADOWING_VIDEO_SUGGESTIONS) return selected;
   seenVideoIds.add(entry.videoId);
   selected.push({
    videoId: entry.videoId,
    title: entry.title,
    channelId: entry.channelId,
    channelTitle: entry.channelTitle,
    publishedAt: entry.publishedAt,
   });
  }
 }

 return selected;
}
