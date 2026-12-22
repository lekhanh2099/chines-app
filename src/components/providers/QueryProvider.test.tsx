import { QueryClient, QueryObserver, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createElement, type EffectCallback } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

type SessionListener = Parameters<SupabaseClient["auth"]["onAuthStateChange"]>[0];

const harness = vi.hoisted(() => ({
 effects: new Array<EffectCallback>(),
 listeners: new Set<SessionListener>(),
}));
vi.mock("react", async (importOriginal) => {
 const original = await importOriginal<typeof import("react")>();
 return {
  ...original,
  useEffect: (effect: EffectCallback) => harness.effects.push(effect),
 };
});
vi.mock("@/lib/supabase/client", () => ({
 createClient: () => ({
  auth: {
   onAuthStateChange: (listener: SessionListener) => {
    harness.listeners.add(listener);
    const unsubscribe = () => harness.listeners.delete(listener);
    return { data: { subscription: { unsubscribe } } };
   },
  },
 }),
}));
vi.mock("@/lib/supabase/client-session", () => ({ getClientSessionUser: async () => null }));

import { QueryProvider } from "./QueryProvider";

type Page = ReturnType<typeof openPage>;

function openPage() {
 harness.effects.length = 0;
 const browser = new EventTarget();
 vi.stubGlobal("window", browser);
 let client = new QueryClient();
 function Content() {
  client = useQueryClient();
  return null;
 }
 renderToStaticMarkup(createElement(QueryProvider, null, createElement(Content)));
 const cleanups = harness.effects.map((effect) => effect());

 return {
  /** Something that this page shows, and how often it was asked for. */
  async show(name: string, load: () => Promise<string>) {
   const queryFn = vi.fn(load);
   const part = new QueryObserver(client, { queryKey: [name], queryFn, retry: false });
   part.subscribe(() => {});
   await vi.waitFor(() => expect(part.getCurrentResult().isFetching).toBe(false));
   return { timesAsked: () => queryFn.mock.calls.length };
  },
  reconnect: () => void browser.dispatchEvent(new Event("online")),
  renewSession: () => harness.listeners.forEach((listener) => listener("TOKEN_REFRESHED", null)),
  close: () => cleanups.forEach((cleanup) => cleanup?.()),
 };
}

afterEach(() => vi.unstubAllGlobals());

describe("what a page could not load", () => {
 it.each([
  { name: "the connection is back", signal: (page: Page) => page.reconnect() },
  { name: "the session is renewed", signal: (page: Page) => page.renewSession() },
 ])("is asked for again once $name", async ({ signal }) => {
  const page = openPage();
  const loaded = await page.show("lesson", async () => "Lesson 1");
  const failed = await page.show("notes", async () => {
   throw new TypeError("Failed to fetch");
  });

  signal(page);
  expect(failed.timesAsked()).toBe(2);
  expect(loaded.timesAsked()).toBe(1);

  page.close();
  signal(page);
  expect(failed.timesAsked()).toBe(2);
 });
});
