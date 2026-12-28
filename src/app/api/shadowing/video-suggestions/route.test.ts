import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
 getClaims: vi.fn(),
 loadShadowingVideoSuggestions: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
 createClient: vi.fn(async () => ({ auth: { getClaims: mocks.getClaims } })),
}));
vi.mock("@/features/youtube-shadowing/server/video-suggestions.server", () => ({
 loadShadowingVideoSuggestions: mocks.loadShadowingVideoSuggestions,
}));

import { GET } from "./route";

function createRequest(query = "") {
 return new NextRequest(`https://app.example/api/shadowing/video-suggestions${query}`);
}

describe("GET /api/shadowing/video-suggestions", () => {
 beforeEach(() => {
  mocks.getClaims.mockReset();
  mocks.loadShadowingVideoSuggestions.mockReset();
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });
 });

 it("returns 401 when unauthenticated", async () => {
  mocks.getClaims.mockResolvedValue({ data: null, error: null });

  const response = await GET(createRequest("?topic=technology"));

  expect(response.status).toBe(401);
  expect(mocks.loadShadowingVideoSuggestions).not.toHaveBeenCalled();
 });

 it("returns 400 for a missing or unknown topic", async () => {
  for (const query of ["", "?topic=cooking"]) {
   const response = await GET(createRequest(query));

   expect(response.status).toBe(400);
   await expect(response.json()).resolves.toMatchObject({ code: "VIDEO_TOPIC_INVALID" });
  }
  expect(mocks.loadShadowingVideoSuggestions).not.toHaveBeenCalled();
 });

 it("returns the suggestions of the topic without letting them be stored", async () => {
  const suggestions = {
   topic: "technology",
   videos: [
    {
     videoId: "fZbHTdq4LbE",
     title: "超越苹果的MR头显，会是它吗？",
     channelId: "UC2cRwTuSWxxEtrRnT4lrlQA",
     channelTitle: "Mediastorm影视飓风",
     publishedAt: "2026-12-02T10:00:00.000Z",
    },
   ],
   unavailableChannelCount: 0,
  };
  mocks.loadShadowingVideoSuggestions.mockResolvedValue(suggestions);

  const response = await GET(createRequest("?topic=technology"));

  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  await expect(response.json()).resolves.toEqual(suggestions);
  expect(mocks.loadShadowingVideoSuggestions).toHaveBeenCalledWith("technology");
 });

 it("returns 502 when no feed could be loaded", async () => {
  mocks.loadShadowingVideoSuggestions.mockRejectedValue(new Error("feeds down"));

  const response = await GET(createRequest("?topic=news"));

  expect(response.status).toBe(502);
  await expect(response.json()).resolves.toMatchObject({ code: "VIDEO_FEEDS_UNAVAILABLE" });
 });
});
