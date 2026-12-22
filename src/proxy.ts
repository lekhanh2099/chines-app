import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import {
 defaultAppLocale,
 getLocaleFromPathname,
 localizePathname,
 stripLocaleFromPathname,
} from "@/i18n/config";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/middleware";
import { currentTextbookHref } from "@/lib/textbook-address";

const handleI18nRouting = createMiddleware(routing);

function isInfrastructurePath(pathname: string) {
 return (
  pathname === "/api" ||
  pathname.startsWith("/api/") ||
  pathname === "/auth/callback" ||
  pathname === "/auth/confirm"
 );
}

/** Saved notes and bookmarks still name a lesson in the query. */
function redirectToLessonPage({ nextUrl }: NextRequest) {
 const href = `${stripLocaleFromPathname(nextUrl.pathname)}${nextUrl.search}`;
 const currentHref = currentTextbookHref(href);
 if (currentHref === href) return null;

 const locale = getLocaleFromPathname(nextUrl.pathname) ?? defaultAppLocale;
 return NextResponse.redirect(new URL(localizePathname(currentHref, locale), nextUrl));
}

export async function proxy(request: NextRequest) {
 const response = isInfrastructurePath(request.nextUrl.pathname)
  ? NextResponse.next({ request })
  : (redirectToLessonPage(request) ?? handleI18nRouting(request));

 return updateSession(request, response);
}

export const config = {
 matcher: [
  "/((?!_next/static|_next/image|_vercel/|\\.well-known/workflow/|audio/|fonts/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|webmanifest|woff|woff2|ttf|otf|ttc|mp3|m4a|ogg|wav)$).*)",
 ],
};
