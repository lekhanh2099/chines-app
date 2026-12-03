import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type {
 fetchHanziHomeLessonDetail,
 fetchHanziHomeLessonVocabulary,
} from "@/features/hanzihome/repositories/hanzihome-content-api-client";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
 fetchHanziHomeLessonDetail: vi.fn<typeof fetchHanziHomeLessonDetail>(),
 fetchHanziHomeLessonVocabulary: vi.fn<typeof fetchHanziHomeLessonVocabulary>(),
}));

vi.mock(
 "@/features/hanzihome/repositories/hanzihome-content-api-client",
 async (importOriginal) => ({
  ...(await importOriginal<
   typeof import("@/features/hanzihome/repositories/hanzihome-content-api-client")
  >()),
  ...apiMocks,
 }),
);

import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import { lessonResourceStaleTime } from "@/features/hanzihome/utils/lesson-prefetch";
import { usePrefetchHanziHomeLesson } from "./useHanziHomeLessonResources";

const prefetchRoute = vi.fn<Parameters<typeof usePrefetchHanziHomeLesson>[0]>();

describe("lesson prefetch command", () => {
 let client: QueryClient;
 beforeEach(() => {
  vi.clearAllMocks();
  apiMocks.fetchHanziHomeLessonDetail.mockResolvedValue(null);
  apiMocks.fetchHanziHomeLessonVocabulary.mockResolvedValue(null);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 });
 afterEach(() => client.clear());
 function command() {
  const captures: ReturnType<typeof usePrefetchHanziHomeLesson>[] = [];
  function Probe() {
   captures.push(usePrefetchHanziHomeLesson(prefetchRoute));
   return null;
  }
  renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(Probe)));
  const prefetch = captures[0];
  if (!prefetch) throw new Error("Missing prefetch command");
  return prefetch;
 }
 async function settled(id: string) {
  await vi.waitFor(() => {
   expect(client.getQueryState(hanzihomeQueryKeys.lessonDetail(id))?.fetchStatus).toBe("idle");
   expect(
    client.getQueryState(hanzihomeQueryKeys.lessonResource(id, "vocabulary"))?.fetchStatus,
   ).toBe("idle");
  });
 }
 it("does not request an empty target", () => {
  command()("", "/hanzihome?courseId=a");
  expect(prefetchRoute).not.toHaveBeenCalled();
  expect(apiMocks.fetchHanziHomeLessonDetail).not.toHaveBeenCalled();
  expect(apiMocks.fetchHanziHomeLessonVocabulary).not.toHaveBeenCalled();
 });
 it("prefetches the matching route and both resources from the server, deduplicating pending and fresh data", async () => {
  let finish = () => {};
  apiMocks.fetchHanziHomeLessonDetail.mockImplementation(
   () =>
    new Promise((resolve) => {
     finish = () => resolve(null);
    }),
  );
  const prefetch = command();
  prefetch("lesson-2", "/hanzihome?courseId=a&lesson=2");
  prefetch("lesson-2", "/hanzihome?courseId=a&lesson=2");
  expect(apiMocks.fetchHanziHomeLessonDetail).toHaveBeenCalledTimes(1);
  expect(apiMocks.fetchHanziHomeLessonVocabulary).toHaveBeenCalledTimes(1);
  expect(apiMocks.fetchHanziHomeLessonDetail).toHaveBeenCalledWith("lesson-2", {
   signal: expect.any(AbortSignal),
  });
  finish();
  await settled("lesson-2");
  prefetch("lesson-2", "/hanzihome?courseId=a&lesson=2");
  await settled("lesson-2");
  expect(apiMocks.fetchHanziHomeLessonDetail).toHaveBeenCalledTimes(1);
  expect(apiMocks.fetchHanziHomeLessonVocabulary).toHaveBeenCalledTimes(1);
  expect(prefetchRoute).toHaveBeenLastCalledWith("/hanzihome?courseId=a&lesson=2");
 });
 it("refreshes stale resources from the server", async () => {
  client.setQueryData(hanzihomeQueryKeys.lessonDetail("lesson"), null, {
   updatedAt: Date.now() - lessonResourceStaleTime - 1,
  });
  client.setQueryData(hanzihomeQueryKeys.lessonResource("lesson", "vocabulary"), null, {
   updatedAt: Date.now() - lessonResourceStaleTime - 1,
  });
  command()("lesson", "/hanzihome?courseId=a&lesson=1");
  await settled("lesson");
  expect(apiMocks.fetchHanziHomeLessonDetail).toHaveBeenCalledWith("lesson", {
   signal: expect.any(AbortSignal),
  });
  expect(apiMocks.fetchHanziHomeLessonVocabulary).toHaveBeenCalledWith("lesson", {
   signal: expect.any(AbortSignal),
  });
 });
 it("aborts an in-flight lesson request when its query is canceled", async () => {
  const aborted = vi.fn();
  apiMocks.fetchHanziHomeLessonDetail.mockImplementationOnce(
   (_lessonId, options) =>
    new Promise((resolve) => {
     options?.signal?.addEventListener("abort", () => {
      aborted();
      resolve(null);
     });
    }),
  );
  command()("lesson", "/hanzihome?courseId=a&lesson=1");
  await client.cancelQueries({ queryKey: hanzihomeQueryKeys.lessonDetail("lesson") });
  expect(aborted).toHaveBeenCalledOnce();
 });

 it("retains a failed resource status and permits an explicit next prefetch", async () => {
  apiMocks.fetchHanziHomeLessonDetail.mockRejectedValueOnce(new Error("Detail failed"));
  const prefetch = command();
  prefetch("lesson", "/hanzihome?courseId=a&lesson=1");
  await settled("lesson");
  expect(client.getQueryState(hanzihomeQueryKeys.lessonDetail("lesson"))?.status).toBe("error");
  expect(
   client.getQueryState(hanzihomeQueryKeys.lessonResource("lesson", "vocabulary"))?.status,
  ).toBe("success");
  prefetch("lesson", "/hanzihome?courseId=a&lesson=1");
  await settled("lesson");
  expect(client.getQueryState(hanzihomeQueryKeys.lessonDetail("lesson"))?.status).toBe("success");
  expect(apiMocks.fetchHanziHomeLessonDetail).toHaveBeenCalledTimes(2);
  expect(apiMocks.fetchHanziHomeLessonVocabulary).toHaveBeenCalledTimes(1);
 });
});
