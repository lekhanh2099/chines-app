import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import messages from "../../../../messages/vi/skills-hub.json";
import { SkillsHubWeekStrip } from "./SkillsHubWeekStrip";

vi.mock("react", async (importOriginal) => {
 const react = await importOriginal<typeof import("react")>();
 return {
  ...react,
  // The strip shows in the browser only.
  useSyncExternalStore: (_subscribe: () => void, getSnapshot: () => boolean) => getSnapshot(),
 };
});
vi.mock("@/features/youtube-shadowing/hooks/usePracticeLedger", () => ({
 usePracticeLedger: () => ({ ledger: { sessions: [], practiceDates: ["2026-12-27"] } }),
}));

beforeEach(() => vi.stubEnv("TZ", "Asia/Ho_Chi_Minh"));
afterEach(() => vi.unstubAllEnvs());

it("names the days of the learner, whatever the time zone of the server", () => {
 const html = renderToStaticMarkup(
  <QueryClientProvider client={new QueryClient()}>
   <NextIntlClientProvider
    locale="vi"
    timeZone="UTC"
    now={new Date("2026-12-27T01:00:00Z")}
    messages={{ SkillsHub: messages }}
   >
    <SkillsHubWeekStrip />
   </NextIntlClientProvider>
  </QueryClientProvider>,
 );
 const days = [...html.matchAll(/sr-only">([^:]+):/gu)].map((match) => match[1]);

 expect(days[0]).toBe("Thứ Hai");
 expect(days[6]).toBe("Chủ Nhật");
});
