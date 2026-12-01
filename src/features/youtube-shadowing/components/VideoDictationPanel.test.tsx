import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import shadowingMessages from "../../../../messages/vi/youtube-shadowing.json";
import { VideoDictationPanel, shouldSubmitDictationEnter } from "./VideoDictationPanel";

it("uses the Vietnamese interface font for the Chinese input's placeholder", () => {
 const noop = () => undefined;
 const html = renderToStaticMarkup(
  <NextIntlClientProvider
   locale="vi"
   timeZone="UTC"
   messages={{ YoutubeShadowing: shadowingMessages }}
  >
   <VideoDictationPanel
    currentIndex={0}
    totalSegments={1}
    expectedText="你好"
    draft=""
    checked={false}
    currentScore={0}
    attemptedCount={0}
    averageScore={0}
    playbackRate="1"
    hasPlayerError={false}
    onDraftChange={noop}
    onCheck={noop}
    onRetry={noop}
    onListen={noop}
    onPrevious={noop}
    onNext={noop}
    onPlaybackRateChange={noop}
   />
  </NextIntlClientProvider>,
 );

 expect(html).toMatch(
  /<input[^>]*placeholder:\[font-family:var\(--font-vietnamese\)\][^>]*lang="zh-CN"/,
 );
});

describe("shouldSubmitDictationEnter", () => {
 it("does not submit while IME composition is active", () => {
  expect(shouldSubmitDictationEnter({ key: "Enter", isComposing: true })).toBe(false);
 });

 it("submits on Enter when IME composition is finished", () => {
  expect(shouldSubmitDictationEnter({ key: "Enter", isComposing: false })).toBe(true);
 });

 it("ignores non-Enter keys", () => {
  expect(shouldSubmitDictationEnter({ key: "a", isComposing: false })).toBe(false);
  expect(shouldSubmitDictationEnter({ key: "Escape", isComposing: false })).toBe(false);
 });
});
