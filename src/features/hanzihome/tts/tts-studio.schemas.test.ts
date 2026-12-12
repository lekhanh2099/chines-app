import { describe, expect, it } from "vitest";

import { buildCacheKey } from "@/lib/audio/tts-cache";
import {
 splitTtsStudioText,
 ttsClipDraftSchema,
 ttsClipRowSchema,
 ttsStudioDraftSchema,
} from "./tts-studio.schemas";
import { decodeJson, encodeJson } from "@/lib/schema/storage";

describe("HanziHome TTS Studio contracts", () => {
 it("restores the exact editable text and selection and rejects corrupt local drafts", () => {
  const draft = {
   text: "  你好。\n世界！ ",
   title: "Ghi chú",
   rate: 0.9,
   mode: "sentence",
   activeSegmentIndex: 1,
  } satisfies Parameters<typeof ttsStudioDraftSchema.encode>[0];
  const raw = encodeJson(draft, ttsStudioDraftSchema);
  if (!raw) throw new Error("Missing draft");
  expect(decodeJson(raw, ttsStudioDraftSchema)).toEqual(draft);
  expect(decodeJson("{", ttsStudioDraftSchema)).toBeNull();
  expect(
   decodeJson(JSON.stringify({ ...draft, activeSegmentIndex: -1 }), ttsStudioDraftSchema),
  ).toBeNull();
  expect(
   decodeJson(JSON.stringify({ ...draft, text: "字".repeat(10_001) }), ttsStudioDraftSchema),
  ).toBeNull();
 });
 it("uses the existing text/voice/rate cache contract for new clips", () => {
  const text = "你好，世界。";
  const voice = "zh-CN-XiaoxiaoNeural";
  const rate = 1;
  expect(
   ttsClipDraftSchema.safeParse({
    folderId: null,
    title: "Greeting",
    text,
    voice,
    rate,
    cacheKey: buildCacheKey(text, voice, rate),
   }).success,
  ).toBe(true);
  expect(
   ttsClipDraftSchema.safeParse({
    folderId: null,
    title: "Greeting",
    text,
    voice,
    rate,
    cacheKey: buildCacheKey(text, voice, 1.25),
   }).success,
  ).toBe(false);
 });

 it("keeps sentence and paragraph segmentation deterministic", () => {
  const text = "你好。\n\n世界！下一句？";
  expect(splitTtsStudioText(text, "paragraph")).toEqual(["你好。", "世界！下一句？"]);
  expect(splitTtsStudioText(text, "sentence")).toEqual(["你好。", "世界！", "下一句？"]);
  expect(splitTtsStudioText("第一段。\n第二段。", "paragraph")).toEqual(["第一段。", "第二段。"]);
 });

 it("keeps the optimistic-concurrency revision in the persisted clip contract", () => {
  const row = ttsClipRowSchema.safeParse({
   id: "00000000-0000-4000-8000-000000000001",
   user_id: "00000000-0000-4000-8000-000000000002",
   folder_id: null,
   title: "Greeting",
   text: "你好。",
   voice: "zh-CN-XiaoxiaoNeural",
   rate: 1,
   cache_key: buildCacheKey("你好。", "zh-CN-XiaoxiaoNeural", 1),
   revision: 0,
   created_at: "2026-08-14T00:00:00.000Z",
   updated_at: "2026-08-14T00:00:00.000Z",
  });

  expect(row.success).toBe(true);
 });
});
