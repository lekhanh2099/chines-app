import type { EffectCallback } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { AuthApiError } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAppForm } from "@/components/tanstack-form/hooks/form";
import { appLocales, defaultAppLocale } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";
import { toast } from "sonner";
import LoginPage from "./page";

const signInWithPassword = vi.hoisted(() => vi.fn());
const harness = vi.hoisted(() => ({
 effects: new Array<EffectCallback>(),
 learners: new Array<{ id: string }>(),
 getSession: vi.fn(),
}));

vi.mock("react", async (importOriginal) => {
 const original = await importOriginal<typeof import("react")>();
 return {
  ...original,
  useEffect: (effect: EffectCallback) => harness.effects.push(effect),
 };
});
vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({
  supabase: { auth: { signInWithPassword, getSession: harness.getSession } },
  user: harness.learners[0] ?? null,
  isResolved: true,
 }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/i18n/navigation", () => ({
 usePathname: () => "/login",
 useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("@/components/tanstack-form/hooks/form", async (importOriginal) => {
 const original = await importOriginal<typeof import("@/components/tanstack-form/hooks/form")>();
 return { ...original, useAppForm: vi.fn(original.useAppForm) };
});

describe("LoginPage session admission", () => {
 beforeEach(() => {
  vi.clearAllMocks();
 });

 afterEach(() => {
  vi.unstubAllGlobals();
 });

 it.each(appLocales)(
  "%s presents the session-limit message instead of invalid credentials",
  async (locale) => {
   const messages = await loadAppMessages(locale);
   vi.stubGlobal("document", { querySelector: () => null });
   signInWithPassword.mockResolvedValue({
    error: new AuthApiError("HANZIHOME_SESSION_LIMIT_REACHED", 403, undefined),
   });
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages}>
     <LoginPage />
    </NextIntlClientProvider>,
   );
   expect(markup).toContain(messages.Auth.title.login);
   const result = vi.mocked(useAppForm).mock.results[0];
   if (!result || result.type !== "return") throw new Error("Login form was not rendered");
   const form = result.value;
   await form.options.onSubmit?.({
    value: {
     email: "session-limit@example.test",
     password: "Example-password-123!",
     confirmPassword: "",
    },
    formApi: form,
    meta: undefined,
   });
   expect(toast.error).toHaveBeenCalledWith(messages.Auth.toast.loginFailed, {
    description: messages.Auth.toast.sessionLimitReached,
   });
   expect(toast.success).not.toHaveBeenCalled();
  },
 );
 it("finishes the account artwork before following the existing safe return path", async () => {
  const locale = defaultAppLocale;
  const messages = await loadAppMessages(locale);
  renderToStaticMarkup(
   <NextIntlClientProvider locale={locale} messages={messages}>
    <LoginPage />
   </NextIntlClientProvider>,
  );
  const result = vi.mocked(useAppForm).mock.results[0];
  if (!result || result.type !== "return") throw new Error("Login form was not rendered");
  const form = result.value;
  const { promise, resolve } = Promise.withResolvers<void>();
  const dialog = {
   open: false,
   showModal() {
    this.open = true;
   },
   getAnimations: vi.fn(() => [{ finished: promise }]),
  };
  const replace = vi.fn();
  vi.stubGlobal("document", { querySelector: () => dialog });
  vi.stubGlobal("window", {
   matchMedia: () => ({ matches: false }),
   location: { href: "https://example.test/login?next=%2Fnotes", replace },
  });
  signInWithPassword.mockResolvedValue({ error: null });

  const submission = form.options.onSubmit?.({
   value: { email: "reader@example.test", password: "Example-password-123!", confirmPassword: "" },
   formApi: form,
   meta: undefined,
  });
  await vi.waitFor(() => expect(dialog.getAnimations).toHaveBeenCalledWith({ subtree: true }));
  expect(dialog.open).toBe(true);
  expect(replace).not.toHaveBeenCalled();

  resolve();
  await submission;
  expect(replace).toHaveBeenCalledOnce();
  expect(replace).toHaveBeenCalledWith("/vi/notes");
 });
});

describe("LoginPage opened by a learner who is signed in", () => {
 afterEach(() => {
  harness.learners.length = 0;
  vi.unstubAllGlobals();
 });

 it.each([
  { name: "returns to their page", sessions: [{ access_token: "new" }], opened: [["/vi/notes"]] },
  { name: "stays while their session cannot be renewed", sessions: [], opened: [] },
 ])("$name", async ({ sessions, opened }) => {
  const messages = await loadAppMessages(defaultAppLocale);
  const replace = vi.fn();
  vi.stubGlobal("document", { querySelector: () => null });
  vi.stubGlobal("window", {
   location: { href: "https://example.test/login?next=%2Fnotes", replace },
  });
  harness.learners.push({ id: "learner" });
  harness.getSession.mockResolvedValue({ data: { session: sessions[0] ?? null } });
  harness.effects.length = 0;
  renderToStaticMarkup(
   <NextIntlClientProvider locale={defaultAppLocale} messages={messages}>
    <LoginPage />
   </NextIntlClientProvider>,
  );

  for (const effect of harness.effects) effect();
  await new Promise((resolve) => setImmediate(resolve));
  expect(replace.mock.calls).toEqual(opened);
 });
});

it.each(appLocales)("%s renders login without a language switcher", async (locale) => {
 const messages = await loadAppMessages(locale);
 const markup = renderToStaticMarkup(
  <NextIntlClientProvider locale={locale} messages={messages}>
   <LoginPage />
  </NextIntlClientProvider>,
 );

 expect(markup).not.toContain(`>${messages.Common.locales.vi}</button>`);
 expect(markup).not.toContain('role="combobox"');
});
