import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ShadowingPreparedScript } from "../model/youtube-transcript.schemas";
import { useShadowingProgressHistory } from "./useShadowingProgressHistory";

vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({ userId: "learner", isResolved: true }),
}));

const videoId = "aaaaaaaaaaa";
const script = (source: ShadowingPreparedScript["source"], text: string) => ({
 source,
 isTimed: source !== "manual",
 segments: [{ startMs: 0, endMs: 900, text }],
 translations: [`${text} (vi)`],
});

/** The history as a screen of the signed-in learner uses it, on a browser with its own storage. */
function openHistory() {
 const stored = new Map<string, string>();
 vi.stubGlobal("window", {
  localStorage: {
   getItem: (key: string) => stored.get(key) ?? null,
   setItem: (key: string, value: string) => void stored.set(key, value),
  },
 });
 const client = new QueryClient();
 const opened = new Array<ReturnType<typeof useShadowingProgressHistory>>();
 function Screen() {
  opened.push(useShadowingProgressHistory());
  return null;
 }
 const render = () => {
  renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(Screen)));
  const history = opened.at(-1);
  if (!history) throw new Error("The screen did not render");
  return history;
 };
 return { ...render(), saved: () => render().history };
}

afterEach(() => vi.unstubAllGlobals());

describe("savePreparedScript", () => {
 it("keeps a finished script without moving the saved position", () => {
  const { saveProgress, savePreparedScript, saved } = openHistory();
  savePreparedScript(videoId, "智能时代", script("youtube", "你好"));
  expect(saved()).toMatchObject([{ title: "智能时代", sentenceIndex: 0, source: "youtube" }]);

  const [entry] = saved() ?? [];
  if (!entry) throw new Error("The script was not saved");
  saveProgress({ ...entry, sentenceIndex: 7, positionMs: 7_100 });
  savePreparedScript(videoId, "", script("gemini", "您好"));
  expect(saved()).toMatchObject([
   { title: "智能时代", sentenceIndex: 7, positionMs: 7_100, ...script("gemini", "您好") },
  ]);
 });

 it("never puts captions that were still being prepared in place of a pasted script", () => {
  const { savePreparedScript, saved } = openHistory();
  savePreparedScript(videoId, "", script("manual", "大家好"));

  savePreparedScript(videoId, "", script("youtube", "你好"));
  savePreparedScript(videoId, "", script("gemini", "你好"));
  expect(saved()).toMatchObject([script("manual", "大家好")]);

  savePreparedScript(videoId, "", script("manual", "你们好"));
  expect(saved()).toMatchObject([script("manual", "你们好")]);
 });
});
