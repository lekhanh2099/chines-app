import type { ReactNode } from "react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: "", isResolved: true }));
const cache = vi.hoisted(() => ({ savePracticeAnswer: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("@/components/providers/QueryProvider", () => ({
 useOptionalClientSession: () => ({ ...session, userId: session.userId || null }),
}));
vi.mock("./saved-answers-cache", () => cache);
vi.mock("sonner", () => ({ toast }));

import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import { loadAppMessages } from "@/i18n/messages";
import { newQueuedPracticeAttempt, type QueuedPracticeAttempt } from "./practice-attempt-outbox";
import { runHook } from "./run-hook.fixture";
import type { LatestAttempts } from "./saved-answers";
import { useSavedAnswers, type NewSavedAnswer } from "./useSavedAnswers";

const learner = "98321546-f73c-44d9-8077-25ff5a563c79";
const contentIds = ["lesson-1"];
const answer: NewSavedAnswer = {
 contentId: "lesson-1",
 direction: "exercise-1",
 answer: { text: "你好" },
 scorePercent: 100,
};
const messages = await loadAppMessages("vi");

describe("useSavedAnswers", () => {
 let queryClient: QueryClient;
 const Providers = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale="vi" messages={messages}>
   <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  </NextIntlClientProvider>
 );
 type Saved = ReturnType<typeof useSavedAnswers>;
 const openScreen = (steps: readonly ((saved: Saved) => void)[] = [], isEnabled = true) =>
  runHook(() => useSavedAnswers({ surface: "exercise", contentIds, isEnabled }), steps, Providers);
 const storeAnswers = (attempts: LatestAttempts["attempts"]) =>
  queryClient.setQueryData<LatestAttempts>(
   hanzihomeQueryKeys.latestPracticeAttempts(learner, "exercise", contentIds),
   { surface: "exercise", contentIds, attempts },
  );
 const waitOnDevice = (...contents: string[]) =>
  queryClient.setQueryData<QueuedPracticeAttempt[]>(
   hanzihomeQueryKeys.queuedPracticeAttempts(learner),
   contents.map((contentId) =>
    newQueuedPracticeAttempt(learner, {
     surface: "exercise",
     responseMs: null,
     ...answer,
     contentId,
    }),
   ),
  );

 beforeEach(() => {
  vi.resetAllMocks();
  session.userId = learner;
  queryClient = new QueryClient();
 });
 afterEach(() => onlineManager.setOnline(true));

 it("shows a guest nothing and keeps nothing for them", () => {
  session.userId = "";
  expect(openScreen([({ save }) => save(answer)]).status).toBe("hidden");
  expect(cache.savePracticeAnswer).not.toHaveBeenCalled();
 });

 it("loads until the answers are there, and not at all while they are not on the screen", () => {
  expect(openScreen().status).toBe("loading");
  expect(openScreen([], false).status).toBe("hidden");
  storeAnswers([]);
  expect(openScreen()).toMatchObject({ status: "ready", attempts: [], waitingCount: 0 });
 });

 it("says that the answers are missing on a page opened offline, but shows what waits there", () => {
  onlineManager.setOnline(false);
  waitOnDevice("lesson-1");
  expect(openScreen()).toMatchObject({
   status: "failed",
   attempts: [{ direction: "exercise-1", answer: { text: "你好" } }],
   waitingCount: 1,
  });
 });

 it("counts only the waiting answers of its own contents", () => {
  storeAnswers([]);
  waitOnDevice("lesson-1", "lesson-2");
  expect(openScreen()).toMatchObject({ waitingCount: 1, attempts: [{ content_id: "lesson-1" }] });
 });

 it("saves an answer for the learner and offers to save it again when that failed", async () => {
  cache.savePracticeAnswer.mockRejectedValueOnce(new Error("refused"));
  openScreen([({ save }) => save(answer)]);

  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
  const [, attempt] = cache.savePracticeAnswer.mock.calls[0] ?? [];
  expect(attempt).toMatchObject({
   ownerUserId: learner,
   payload: { ...answer, surface: "exercise", responseMs: null },
  });

  const [text, options] = toast.error.mock.calls[0] ?? [];
  expect(text).toBe("Chưa lưu được câu vừa làm.");
  expect(options.action.label).toBe("Lưu lại");
  options.action.onClick();
  await vi.waitFor(() => expect(cache.savePracticeAnswer).toHaveBeenCalledTimes(2));
  expect(cache.savePracticeAnswer).toHaveBeenLastCalledWith(queryClient, attempt);
 });
});
