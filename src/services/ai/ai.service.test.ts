import { afterEach, describe, expect, it, vi } from "vitest";

import { analyzeHanziBasicDetailed } from "./ai.service";
import type { UserApiKeyCredential } from "./user-api-keys.service";

const groqCredential: UserApiKeyCredential = {
 id: "groq-key",
 userId: "user-1",
 provider: "groq",
 label: "Groq fast lookup",
 maskedKey: "gsk_****test",
 isActive: true,
 priority: 0,
 defaultModel: "qwen/qwen3.6-27b",
 lastValidatedAt: null,
 createdAt: "2026-07-16T00:00:00.000Z",
 updatedAt: "2026-07-16T00:00:00.000Z",
 apiKey: "gsk_test",
};

const geminiCredential: UserApiKeyCredential = {
 ...groqCredential,
 id: "gemini-key",
 provider: "gemini",
 label: "Gemini secondary",
 defaultModel: "models/gemini-3.5-flash",
 apiKey: "AIza-test",
};

const lightweightGeminiModel = "models/gemini-3.1-flash-lite";

afterEach(() => {
 vi.unstubAllGlobals();
 vi.unstubAllEnvs();
});

describe("Groq lookup routing", () => {
 it("uses an active Groq key first for lookup requests", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
   new Response(
    JSON.stringify({
     choices: [
      {
       message: {
        content: JSON.stringify({
         hanzi: "学习",
         pinyin: "xuéxí",
         meaning_summary: "học tập",
        }),
       },
      },
     ],
    }),
    { status: 200 },
   ),
  );
  vi.stubGlobal("fetch", fetchMock);

  const result = await analyzeHanziBasicDetailed("学习", {
   userApiKeys: [groqCredential],
   allowGroq: true,
  });

  expect(result.data?.meaning_summary).toBe("học tập");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.groq.com/openai/v1/chat/completions");
  expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
   model: "qwen/qwen3.6-27b",
  });
 });

 it("does not fall back when the selected Groq model fails", async () => {
  vi.stubEnv("GEMINI_API_KEY", "gemini-test");
  const fetchMock = vi
   .fn()
   .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
   .mockResolvedValueOnce(
    new Response(
     JSON.stringify({
      candidates: [
       {
        content: {
         parts: [
          {
           text: JSON.stringify({
            hanzi: "学习",
            pinyin: "xuéxí",
            meaning_summary: "học tập",
           }),
          },
         ],
        },
       },
      ],
     }),
     { status: 200 },
    ),
   );
  vi.stubGlobal("fetch", fetchMock);

  const result = await analyzeHanziBasicDetailed("学习", {
   userApiKeys: [groqCredential, geminiCredential],
   allowGroq: true,
  });

  expect(result.data).toBeNull();
  expect(result.error).toContain("Groq fast lookup");
  expect(fetchMock).toHaveBeenCalledTimes(1);
 });

 it("uses the lightweight system model when no personal key is supplied", async () => {
  vi.stubEnv("GEMINI_API_KEY", "gemini-system-key");
  const fetchMock = vi.fn().mockResolvedValue(
   new Response(
    JSON.stringify({
     candidates: [
      {
       content: {
        parts: [
         {
          text: JSON.stringify({
           hanzi: "学习",
           pinyin: "xuéxí",
           meaning_summary: "học tập",
          }),
         },
        ],
       },
      },
     ],
    }),
    { status: 200 },
   ),
  );
  vi.stubGlobal("fetch", fetchMock);

  const result = await analyzeHanziBasicDetailed("学习", {
   geminiModel: lightweightGeminiModel,
  });

  expect(result.data?.meaning_summary).toBe("học tập");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0]?.[0]).toContain(lightweightGeminiModel);
  const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
  expect(requestBody.systemInstruction.parts[0].text).toContain("lexicography engine");
  expect(requestBody.contents[0].role).toBe("user");
  expect(requestBody.contents[0].parts[0].text).not.toContain("lexicography engine");
 });

 it("sends the Gemini BYOK key through a header instead of the URL", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
   new Response(
    JSON.stringify({
     candidates: [
      {
       content: {
        parts: [
         {
          text: JSON.stringify({
           hanzi: "学习",
           pinyin: "xuéxí",
           meaning_summary: "học tập",
          }),
         },
        ],
       },
      },
     ],
    }),
    { status: 200 },
   ),
  );
  vi.stubGlobal("fetch", fetchMock);

  const result = await analyzeHanziBasicDetailed("学习", {
   userApiKeys: [geminiCredential],
  });

  expect(result.data?.meaning_summary).toBe("học tập");
  const url = String(fetchMock.mock.calls[0]?.[0] ?? "");
  const init = fetchMock.mock.calls[0]?.[1];
  expect(url).not.toContain(geminiCredential.apiKey);
  expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(geminiCredential.apiKey);
 });

 it("ignores Gemini thought parts before parsing the JSON lookup response", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
   new Response(
    JSON.stringify({
     candidates: [
      {
       content: {
        parts: [
         { thought: true, text: "Internal reasoning about 学习" },
         {
          text: JSON.stringify({
           hanzi: "学习",
           pinyin: "xuéxí",
           meaning_summary: "học tập",
          }),
         },
        ],
       },
      },
     ],
    }),
    { status: 200 },
   ),
  );
  vi.stubGlobal("fetch", fetchMock);

  const result = await analyzeHanziBasicDetailed("学习", {
   userApiKeys: [geminiCredential],
  });

  expect(result.data?.meaning_summary).toBe("học tập");
 });
});
