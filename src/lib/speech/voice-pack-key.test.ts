import { describe, expect, it } from "vitest";

import {
 voicePackClipId,
 voicePackClipPath,
 voicePackFileStem,
 voicePackLanguage,
 voicePackSlug,
} from "./voice-pack-key";

describe("voice pack keys", () => {
 it("maps default Mandarin and Vietnamese voices and bare language codes to their pack language", () => {
  expect(voicePackLanguage("zh")).toBe("zh");
  expect(voicePackLanguage("vi")).toBe("vi");
  expect(voicePackLanguage("zh-CN-XiaoxiaoNeural")).toBe("zh");
  expect(voicePackLanguage("vi-VN-HoaiMyNeural")).toBe("vi");
  expect(voicePackLanguage("zh-CN-YunxiNeural")).toBe("");
  expect(voicePackLanguage("zh-CN-XiaoyiNeural")).toBe("");
  expect(voicePackLanguage("zh-CN-YunjianNeural")).toBe("");
  expect(voicePackLanguage("zh-CN-YunyangNeural")).toBe("");
  expect(voicePackLanguage("en-US-AriaNeural")).toBe("");
 });

 it("keys a clip by language and whitespace-normalized text", () => {
  const id = voicePackClipId("zh", "开户");
  expect(id).toMatch(/^[0-9a-f]{14}$/u);
  expect(voicePackClipId("zh", "  开户 ")).toBe(id);
  expect(voicePackClipId("vi", "开户")).not.toBe(id);
  expect(voicePackClipPath("zh", "kaihu-0a1b2c")).toBe("/audio/voice-pack/zh/kaihu-0a1b2c.mp3");
 });

 it("names a clip file after its pinyin or Vietnamese text, in plain ASCII", () => {
  expect(voicePackSlug("kāihù")).toBe("kaihu");
  expect(voicePackSlug("Tính từ, Danh từ")).toBe("tinh-tu-danh-tu");
  expect(voicePackSlug("điên")).toBe("dien");
  expect(voicePackSlug("…")).toBe("clip");
  expect(voicePackFileStem("fēng", "0ca7dfff70f86a")).toBe("feng-0ca7df");
 });

 it("matches the ids the generator scripts wrote", () => {
  // Fixed vectors from the generated pack: a change to the hash would orphan every clip.
  expect(voicePackClipId("zh", "订购")).toBe("0d94eb3d4300ed");
  expect(voicePackClipId("vi", "đặt hàng")).toBe("086be200f4635f");
 });
});
