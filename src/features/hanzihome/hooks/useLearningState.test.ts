import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const localFirst = vi.hoisted(() => ({
 load: vi.fn(),
 save: vi.fn(),
 sync: vi.fn(),
 refresh: vi.fn(),
}));

vi.mock("@/features/hanzihome/local/learning-state-local-first", () => ({
 loadLearningStateLocalFirst: localFirst.load,
 saveLearningStateLocalFirst: localFirst.save,
 syncPendingLearningStateMutations: localFirst.sync,
 refreshLearningStateFromRemoteIfClean: localFirst.refresh,
}));

vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({
  userId: "test-user-123",
  isResolved: true,
 }),
}));

import {
 getLearningStateSyncState,
 useLearningSettings,
 useLearningState,
} from "./useLearningState";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import type { UserLearningState } from "@/features/hanzihome/types";
import {
 emptyLearningState,
 defaultLessonTextDisplaySettings,
 normalizeLearningState,
} from "@/features/hanzihome/utils/learning-state";

describe("A2 — Learning-state Durability and Retry Intent Recovery", () => {
 let queryClient: QueryClient;

 beforeEach(() => {
  vi.resetAllMocks();
  queryClient = new QueryClient({
   defaultOptions: { queries: { retry: false } },
  });
  localFirst.load.mockResolvedValue(normalizeLearningState(emptyLearningState));
  localFirst.sync.mockResolvedValue({
   status: "synced",
   syncedCount: 1,
   pendingCount: 0,
  });
 });

 it("queues independent per-book changes through the same owner without replacing siblings", async () => {
  localFirst.save.mockResolvedValue(undefined);
  function Actions() {
   const learning = useLearningState();
   learning.updateSettings({
    bookDisplayModes: { "catalog:a": { ...defaultLessonTextDisplaySettings, hanziSize: "xl" } },
   });
   learning.updateSettings({
    bookDisplayModes: { "static:a": { ...defaultLessonTextDisplaySettings, showMeaning: true } },
   });
   learning.updateSettings({ bookResume: { "catalog:a": { lessonId: "a1", module: "vocab" } } });
   learning.updateSettings({
    bookResume: { "static:a": { lessonId: "static-a2", module: "text" } },
   });
   return null;
  }
  renderToStaticMarkup(
   createElement(QueryClientProvider, { client: queryClient }, createElement(Actions)),
  );
  await vi.waitFor(() => expect(localFirst.save).toHaveBeenCalledTimes(4));
  expect(localFirst.save.mock.calls[3]?.[0]).toBe("test-user-123");
  expect(localFirst.save.mock.calls[3]?.[2]).toMatchObject({
   settings: {
    bookDisplayModes: { "catalog:a": { hanziSize: "xl" }, "static:a": { showMeaning: true } },
    bookResume: {
     "catalog:a": { lessonId: "a1", module: "vocab" },
     "static:a": { lessonId: "static-a2", module: "text" },
    },
   },
  });
 });

 it("queues book study times per book alongside resume targets without replacing siblings", async () => {
  localFirst.save.mockResolvedValue(undefined);
  function Actions() {
   const learning = useLearningState();
   learning.updateSettings({
    bookResume: { "catalog:a": { lessonId: "a1", module: "vocab" } },
    bookLastStudiedAt: { "catalog:a": "2026-11-12T08:00:00.000Z" },
   });
   learning.updateSettings({
    bookResume: { "static:nhip-cau": { lessonId: "nhip-cau-lesson-03", module: "text" } },
    bookLastStudiedAt: { "static:nhip-cau": "2026-11-12T09:00:00.000Z" },
   });
   return null;
  }
  renderToStaticMarkup(
   createElement(QueryClientProvider, { client: queryClient }, createElement(Actions)),
  );
  await vi.waitFor(() => expect(localFirst.save).toHaveBeenCalledTimes(2));
  expect(localFirst.save.mock.calls[1]?.[2]).toMatchObject({
   settings: {
    bookResume: {
     "catalog:a": { lessonId: "a1", module: "vocab" },
     "static:nhip-cau": { lessonId: "nhip-cau-lesson-03", module: "text" },
    },
    bookLastStudiedAt: {
     "catalog:a": "2026-11-12T08:00:00.000Z",
     "static:nhip-cau": "2026-11-12T09:00:00.000Z",
    },
   },
  });
 });

 afterEach(() => {
  queryClient.clear();
 });

 it("executes the existing local-first read when the query starts offline", async () => {
  function ReadState() {
   useLearningState();
   return null;
  }
  const wasOnline = onlineManager.isOnline();
  onlineManager.setOnline(false);
  try {
   renderToStaticMarkup(
    createElement(QueryClientProvider, { client: queryClient }, createElement(ReadState)),
   );
   const query = queryClient
    .getQueryCache()
    .find({ queryKey: hanzihomeQueryKeys.learningState("test-user-123") });
   if (!query) throw new Error("Learning-state query was not registered");
   await query.fetch();
   expect(localFirst.load).toHaveBeenCalledWith("test-user-123");
   expect(query.state.data).toEqual(normalizeLearningState(emptyLearningState));
   expect(localFirst.sync).not.toHaveBeenCalled();
  } finally {
   onlineManager.setOnline(wasOnline);
  }
 });

 it("reads settings from the current owner's whole-state query without rewriting it", () => {
  const ownerState: UserLearningState = {
   ...emptyLearningState,
   settings: {
    lessonTextDisplayMode: { ...defaultLessonTextDisplaySettings, hanziFont: "songti" },
   },
   bookmarks: { ...emptyLearningState.bookmarks, vocab: ["saved"] },
  };
  queryClient.setQueryData(hanzihomeQueryKeys.learningState("test-user-123"), ownerState);
  queryClient.setQueryData<UserLearningState>(hanzihomeQueryKeys.learningState("other-owner"), {
   ...emptyLearningState,
   settings: {
    lessonTextDisplayMode: { ...defaultLessonTextDisplaySettings, hanziFont: "noto-sans" },
   },
  });
  const captured: ReturnType<typeof useLearningSettings>[] = [];
  function Settings() {
   captured.push(useLearningSettings());
   return null;
  }
  renderToStaticMarkup(
   createElement(QueryClientProvider, { client: queryClient }, createElement(Settings)),
  );
  expect(captured).toEqual([ownerState.settings]);
  expect(queryClient.getQueryData(hanzihomeQueryKeys.learningState("test-user-123"))).toEqual(
   ownerState,
  );
 });

 it("keeps default settings while this owner has no data, even when another owner's cache is warm", () => {
  queryClient.setQueryData<UserLearningState>(hanzihomeQueryKeys.learningState("other-owner"), {
   ...emptyLearningState,
   settings: {
    lessonTextDisplayMode: { ...defaultLessonTextDisplaySettings, hanziFont: "songti" },
   },
  });
  const captured: ReturnType<typeof useLearningSettings>[] = [];
  function Settings() {
   captured.push(useLearningSettings());
   return null;
  }
  renderToStaticMarkup(
   createElement(QueryClientProvider, { client: queryClient }, createElement(Settings)),
  );
  expect(captured).toEqual([emptyLearningState.settings]);
  expect(localFirst.save).not.toHaveBeenCalled();
 });

 it("Invariant: When local IndexedDB save fails, intent is preserved and retrySync recovers persistence", async () => {
  // First save fails due to storage error (e.g. quota, transaction aborted)
  localFirst.save.mockRejectedValueOnce(new Error("IndexedDB quota exceeded"));

  let hookResult: ReturnType<typeof useLearningState> | undefined;
  function TestComponent() {
   hookResult = useLearningState();
   return null;
  }

  renderToStaticMarkup(
   createElement(QueryClientProvider, { client: queryClient }, createElement(TestComponent)),
  );

  expect(hookResult).toBeDefined();
  if (!hookResult) throw new Error("hookResult was not captured");

  hookResult.toggleBookmark("vocab", "char-1");

  // Allow in-flight chain to reject
  await new Promise((resolve) => setTimeout(resolve, 10));

  // Verify save was attempted and failed
  expect(localFirst.save).toHaveBeenCalledTimes(1);
  expect(getLearningStateSyncState("test-user-123").durability).toBe("failed");
  expect(getLearningStateSyncState("test-user-123").status).toBe("error");

  // Storage recovers: next save will succeed
  localFirst.save.mockResolvedValueOnce(undefined);

  // User clicks "Retry"
  const retryResult = await hookResult.retrySync();

  // Verify that save was retried with the original intent
  expect(localFirst.save).toHaveBeenCalledTimes(2);
  expect(localFirst.save).toHaveBeenLastCalledWith(
   "test-user-123",
   expect.any(Object),
   expect.objectContaining({
    bookmarks: expect.objectContaining({ vocab: ["char-1"] }),
   }),
  );

  // Durability recovers to durable and remote sync succeeds
  expect(retryResult.status).toBe("synced");
  expect(getLearningStateSyncState("test-user-123").durability).toBe("durable");
 });

 it("A2 Invariant: retries failed intents in order without letting the first stale state erase the second", async () => {
  localFirst.save.mockRejectedValue(new Error("Storage unavailable"));
  let retry = () => Promise.resolve();
  function Actions() {
   const learning = useLearningState();
   retry = async () => {
    await learning.retrySync();
   };
   learning.toggleBookmark("vocab", "retry-a");
   learning.toggleBookmark("vocab", "retry-b");
   return null;
  }
  renderToStaticMarkup(
   createElement(QueryClientProvider, { client: queryClient }, createElement(Actions)),
  );
  await vi.waitFor(() => expect(localFirst.save).toHaveBeenCalledTimes(2));
  await retry();
  expect(localFirst.save).toHaveBeenCalledTimes(3);
  localFirst.save.mockResolvedValue(undefined);
  await retry();
  expect(localFirst.save).toHaveBeenCalledTimes(5);
  const retriedA = localFirst.save.mock.calls[3];
  const retriedB = localFirst.save.mock.calls[4];
  expect(retriedA?.[1]).toEqual(retriedB?.[1]);
  expect(retriedA?.[2]).toEqual(retriedB?.[2]);
  expect(retriedA?.[2]).toEqual(
   expect.objectContaining({
    bookmarks: expect.objectContaining({ vocab: ["retry-a", "retry-b"] }),
   }),
  );
 });
});
