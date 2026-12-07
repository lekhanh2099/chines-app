import type { ShadowingVideoTopic } from "./video-suggestions.schemas";

export type ShadowingVideoChannel = {
 channelId: string;
 title: string;
 topics: readonly ShadowingVideoTopic[];
};

// Channel IDs were read from each channel's own YouTube page and confirmed against its
// upload feed on 2026-12-07. Add a channel only after the same two checks: a guessed handle
// can resolve to an unrelated channel.
export const SHADOWING_VIDEO_CHANNELS: readonly ShadowingVideoChannel[] = [
 {
  channelId: "UCcLK3j-XWdGBnt5bR9NJHaQ",
  title: "CCTV中国中央电视台",
  topics: ["broadcast"],
 },
 {
  channelId: "UCnAsZ46UTeFEgwOEwMezngQ",
  title: "CCTV中文",
  topics: ["broadcast", "news"],
 },
 {
  channelId: "UCilwQlk62k1z7aUEZPOB6yw",
  title: "小Lin说",
  topics: ["news"],
 },
 {
  channelId: "UC99XkAM3Y82ONvdpwUYmOZg",
  title: "DW 中文",
  topics: ["news"],
 },
 {
  channelId: "UCGWYKICLOE8Wxy7q3eYXmPA",
  title: "最佳拍档",
  topics: ["technology"],
 },
 {
  channelId: "UC5mVFJf71Ax6TJZcbmTnilw",
  title: "老石谈芯",
  topics: ["technology"],
 },
 {
  channelId: "UC4dtpugIYK56S_7btf5a-iQ",
  title: "林亦LYi",
  topics: ["technology"],
 },
 {
  channelId: "UC2cRwTuSWxxEtrRnT4lrlQA",
  title: "Mediastorm影视飓风",
  topics: ["technology"],
 },
 {
  channelId: "UCeUJO1H3TEXu2syfAAPjYKQ",
  title: "极客湾Geekerwan",
  topics: ["technology"],
 },
 {
  channelId: "UCulFhrW_YCwkq_BP16C82mA",
  title: "一条Yit",
  topics: ["lifestyle"],
 },
 {
  channelId: "UCP-3kpzMMSUek7EqStDWypA",
  title: "盗月社食遇记",
  topics: ["lifestyle"],
 },
 {
  channelId: "UCYYovKIet5sKaudarGUneYw",
  title: "食贫道",
  topics: ["lifestyle"],
 },
];

export function channelsForShadowingVideoTopic(topic: ShadowingVideoTopic) {
 return SHADOWING_VIDEO_CHANNELS.filter((channel) => channel.topics.includes(topic));
}
