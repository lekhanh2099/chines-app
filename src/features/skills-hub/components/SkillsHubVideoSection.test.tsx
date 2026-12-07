import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({ supabase: {}, userId: "user-1", isResolved: true }),
}));

vi.mock("@/i18n/navigation", () => ({
 Link: ({
  children,
  href,
 }: {
  children: ReactNode;
  href: { pathname: string; query: { v: string } };
 }) => <a href={`${href.pathname}?v=${href.query.v}`}>{children}</a>,
 useRouter: () => ({ push: vi.fn() }),
}));

import type { ShadowingVideoSuggestionsResponse } from "@/features/youtube-shadowing/model/video-suggestions.schemas";
import type { ShadowingProgress } from "@/features/youtube-shadowing/model/youtube-transcript.schemas";

import skillsHubMessages from "../../../../messages/vi/skills-hub.json";
import shadowingMessages from "../../../../messages/vi/youtube-shadowing.json";
import { SkillsHubVideoSection } from "./SkillsHubVideoSection";

const historyKey = ["youtube-shadowing", "progress", "hanzihome:shadowing-progress:v1:user-1"];
const suggestionsKey = ["youtube-shadowing", "video-suggestions", "broadcast"];

const practiced: ShadowingProgress = {
 videoId: "aaaaaaaaaaa",
 title: "智能时代，未来已来",
 positionMs: 0,
 sentenceIndex: 8,
 mode: "shadowing",
 savedAt: "2026-12-06T08:00:00.000Z",
 source: "youtube",
 isTimed: true,
 segments: Array.from({ length: 42 }, (_unused, index) => ({
  startMs: index * 1000,
  endMs: index * 1000 + 900,
  text: "你好",
 })),
 translations: [],
};

function suggestion(videoId: string, title: string) {
 return {
  videoId,
  title,
  channelId: "UCnAsZ46UTeFEgwOEwMezngQ",
  channelTitle: "CCTV中文",
  publishedAt: "2026-12-06T08:00:00.000Z",
 };
}

function renderSection(seed: (client: QueryClient) => void) {
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 seed(client);
 return renderToStaticMarkup(
  <QueryClientProvider client={client}>
   <NextIntlClientProvider
    locale="vi"
    timeZone="UTC"
    now={new Date("2026-12-07T08:00:00.000Z")}
    messages={{ SkillsHub: skillsHubMessages, YoutubeShadowing: shadowingMessages }}
   >
    <SkillsHubVideoSection />
   </NextIntlClientProvider>
  </QueryClientProvider>,
 );
}

function seedSuggestions(client: QueryClient, data: ShadowingVideoSuggestionsResponse) {
 client.setQueryData(suggestionsKey, data);
}

describe("SkillsHubVideoSection", () => {
 it("offers the video in progress and hides it from the suggestions", () => {
  const html = renderSection((client) => {
   client.setQueryData(historyKey, [practiced]);
   seedSuggestions(client, {
    topic: "broadcast",
    videos: [
     suggestion("aaaaaaaaaaa", "智能时代，未来已来"),
     suggestion("bbbbbbbbbbb", "第十六届中国航展第一天"),
    ],
    unavailableChannelCount: 0,
   });
  });

  expect(html).toContain("Đang luyện · 8/42 câu");
  expect(html).toContain("Tiếp tục từ câu 9");
  expect(html).toContain('href="/shadowing?v=bbbbbbbbbbb"');
  expect(html.match(/\/shadowing\?v=aaaaaaaaaaa/gu)).toHaveLength(1);
  expect(html).not.toContain("kênh chưa phản hồi");
 });

 it("says when some channels did not respond", () => {
  const html = renderSection((client) => {
   client.setQueryData(historyKey, []);
   seedSuggestions(client, {
    topic: "broadcast",
    videos: [suggestion("bbbbbbbbbbb", "第十六届中国航展第一天")],
    unavailableChannelCount: 2,
   });
  });

  expect(html).toContain("2 kênh chưa phản hồi nên danh sách có thể thiếu.");
  expect(html).not.toContain("Tiếp tục từ câu");
 });

 it("explains an empty list when every suggested video was practiced", () => {
  const html = renderSection((client) => {
   client.setQueryData(historyKey, [practiced]);
   seedSuggestions(client, {
    topic: "broadcast",
    videos: [suggestion("aaaaaaaaaaa", "智能时代，未来已来")],
    unavailableChannelCount: 0,
   });
  });

  expect(html).toContain("Bạn đã luyện hết video mới của chủ đề này");
 });

 it("shows the shared loading state while suggestions are fetched", () => {
  const html = renderSection((client) => client.setQueryData(historyKey, []));

  expect(html).toContain('data-slot="app-loading"');
  expect(html).toContain("Đang tìm video mới của chủ đề Giọng chuẩn MC");
 });
});
