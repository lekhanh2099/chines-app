import { describe, expect, it } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { appLocales } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";
import { VoiceSettingsDialog } from "./VoiceSettingsDialog";
import { STANDARD_MANDARIN_VOICES } from "./mandarin-voices";

describe("VoiceSettingsDialog", () => {
 it.each(appLocales)("renders the localized voice settings trigger (%s)", async (locale) => {
  const messages = await loadAppMessages(locale);
  const html = renderToStaticMarkup(
   <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <VoiceSettingsDialog />
   </NextIntlClientProvider>,
  );
  const trigger = renderToStaticMarkup(<span>{messages.Shell.header.voiceSettings}</span>);
  expect(html).toContain(trigger);
  expect(html).not.toContain("offline");
 });

 it("renders the supplied custom trigger", async () => {
  const messages = await loadAppMessages("vi");
  const html = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <VoiceSettingsDialog trigger={<button>Custom Trigger</button>} />
   </NextIntlClientProvider>,
  );
  expect(html).toContain("Custom Trigger");
 });

 it("exposes standard Mandarin voices with clear descriptions", () => {
  expect(STANDARD_MANDARIN_VOICES.length).toBeGreaterThanOrEqual(4);
  expect(STANDARD_MANDARIN_VOICES[0]?.shortName).toBe("zh-CN-XiaoxiaoNeural");
  expect(STANDARD_MANDARIN_VOICES.some((v) => v.shortName === "zh-CN-YunxiNeural")).toBe(true);
  expect(STANDARD_MANDARIN_VOICES.some((v) => v.shortName === "zh-CN-YunjianNeural")).toBe(true);
 });
});
