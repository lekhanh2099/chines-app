"use client";

import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";

import type { AppLocale } from "@/i18n/config";
import type { AppMessages } from "@/i18n/messages";
import { viMessages } from "@/i18n/vi-messages";

const clientMessages: Record<AppLocale, AppMessages> = { vi: viMessages };

/**
 * Bundles the interface copy with the app instead of receiving it from the server layout, which
 * would repeat every message inside the HTML of every page. The browser keeps the script between
 * pages, so the copy is downloaded once per release.
 */
export function AppIntlProvider({
 locale,
 timeZone,
 children,
}: {
 locale: AppLocale;
 timeZone: string;
 children: ReactNode;
}) {
 return (
  <NextIntlClientProvider locale={locale} messages={clientMessages[locale]} timeZone={timeZone}>
   {children}
  </NextIntlClientProvider>
 );
}
