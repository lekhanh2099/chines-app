import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { routing } from "./routing";

/**
 * Reads the locale from the route instead of the request. A page, its metadata and the layouts
 * render independently, so a page can only be prerendered when each of them that uses
 * `next-intl/server` resolves the locale this way.
 */
export async function resolveRouteLocale(params: Promise<{ locale: string }>) {
 const { locale } = await params;
 if (!hasLocale(routing.locales, locale)) notFound();
 setRequestLocale(locale);
 return locale;
}
