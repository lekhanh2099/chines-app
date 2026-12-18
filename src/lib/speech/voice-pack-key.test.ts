import { describe, expect, it } from "vitest";

import { voicePackClipId, voicePackClipPath, voicePackLanguage } from "./voice-pack-key";

describe("voice pack keys", () => {
 it("maps Mandarin and Vietnamese voices to their pack language", () => {
  expect(voicePackLanguage("zh-CN-XiaoxiaoNeural")).toBe("zh");
  expect(voicePackLanguage("vi-VN-HoaiMyNeural")).toBe("vi");
  expect(voicePackLanguage("en-US-AriaNeural")).toBe("");
 });

 it("keys a clip by language and whitespace-normalized text", () => {
  const id = voicePackClipId("zh", "开户");
  expect(id).toMatch(/^[0-9a-f]{14}$/u);
  expect(voicePackClipId("zh", "  开户 ")).toBe(id);
  expect(voicePackClipId("vi", "开户")).not.toBe(id);
  expect(voicePackClipPath("zh", id)).toBe(`/audio/voice-pack/zh/${id}.mp3`);
 });

 it("matches the ids the generator scripts wrote", () => {
  // Fixed vectors from the generated pack: a change to the hash would orphan every clip.
  expect(voicePackClipId("zh", "订购")).toBe("0d94eb3d4300ed");
  expect(voicePackClipId("vi", "đặt hàng")).toBe("086be200f4635f");
 });
});
