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

vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({
  supabase: { auth: { signInWithPassword } },
  user: null,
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

it.each(appLocales)(
 "%s offers only a return to Vietnamese on login when needed",
 async (locale) => {
  const messages = await loadAppMessages(locale);
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale={locale} messages={messages}>
    <LoginPage />
   </NextIntlClientProvider>,
  );

  const languageButtonText = `>${messages.Common.locales.vi}</button>`;
  if (locale === defaultAppLocale) {
   expect(markup).not.toContain(languageButtonText);
  } else {
   expect(markup).toContain(languageButtonText);
  }
  expect(markup).not.toContain(`>${messages.Common.locales.en}</button>`);
  expect(markup).not.toContain(`>${messages.Common.locales["zh-CN"]}</button>`);
  expect(markup).not.toContain('role="combobox"');
 },
);
