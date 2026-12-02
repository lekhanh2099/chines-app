import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { savePracticeAttempt } from "@/features/hanzihome/practice/practice-attempt-api";
import type { DictationAttempt } from "./dictation-session";
import { useDictationAttempts } from "./useDictationAttempts";

const mocks = vi.hoisted(() => ({
 attempt: vi.fn<typeof savePracticeAttempt>(),
}));
vi.mock("@/features/hanzihome/practice/practice-attempt-api", () => ({
 savePracticeAttempt: mocks.attempt,
}));
vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({ userId: "owner-1", isResolved: true }),
}));
let client: QueryClient;
function controller() {
 const captures: ReturnType<typeof useDictationAttempts>[] = [];
 function Probe() {
  captures.push(useDictationAttempts());
  return null;
 }
 renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(Probe)));
 const hook = captures[0];
 if (!hook) throw new Error("Missing dictation hook");
 return hook;
}
const attempt: DictationAttempt = {
 entryId: "entry-1",
 expectedText: "你好",
 answer: "你",
 score: 50,
 mistakeCount: 1,
 responseMs: 1000,
};
beforeEach(() => {
 vi.resetAllMocks();
 client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
 mocks.attempt.mockResolvedValue({
  id: "attempt-1",
  user_id: "owner-1",
  surface: "dictation",
  content_id: "entry-1",
  direction: null,
  answer: {},
  score: 0.5,
  response_ms: 1000,
  created_at: "2026-10-04T00:00:00Z",
 });
});
afterEach(() => client.clear());
describe("Dictation write ownership", () => {
 it("saves every attempt scoped to the authenticated owner", async () => {
  const hook = controller();
  hook.persistAttempt({ ...attempt, answer: "你好", score: 100, mistakeCount: 0 });
  await vi.waitFor(() => expect(mocks.attempt).toHaveBeenCalledOnce());
  expect(mocks.attempt).toHaveBeenCalledWith(
   expect.objectContaining({ surface: "dictation", contentId: "entry-1", scorePercent: 100 }),
   { expectedOwnerId: "owner-1" },
  );
  hook.persistAttempt(attempt);
  await vi.waitFor(() => expect(mocks.attempt).toHaveBeenCalledTimes(2));
 });
 it("retains a rejected write as an error instead of reporting saved", async () => {
  mocks.attempt.mockRejectedValueOnce(new Error("Rejected"));
  const hook = controller();
  hook.persistAttempt(attempt);
  await vi.waitFor(() => expect(mocks.attempt).toHaveBeenCalledOnce());
 });
});
