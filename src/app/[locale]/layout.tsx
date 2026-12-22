import type { Metadata } from "next";
import { getTimeZone, getTranslations } from "next-intl/server";

import "../globals.css";
import "../theme-palettes.css";
import "../surface-system.css";
import "../responsive-system.css";
import { Typography } from "@/components/ui/display/typography";
import { ThemeProvider } from "@/components/layout/theme/ThemeProvider";
import { AppToaster } from "@/components/layout/runtime/AppToaster";
import { accountTransitionId } from "@/components/layout/runtime/account-transition";
import { AppIntlProvider } from "@/components/providers/AppIntlProvider";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { TooltipProvider } from "@/components/ui/overlays/tooltip";
import { MandarinTtsProvider } from "@/features/speech/MandarinTtsProvider";
import { resolveRouteLocale } from "@/i18n/route-locale";
import { routing } from "@/i18n/routing";
import { THEME_BOOTSTRAP_SCRIPT } from "@/components/layout/theme/theme-contract";
import { STUDY_START_SCRIPT } from "@/components/layout/shell/study-start";

import { PwaServiceWorker } from "@/components/layout/runtime/PwaServiceWorker";
import { AutoSyncReconnectBridge } from "@/features/hanzihome/components/layout/AutoSyncReconnectBridge";
import { PinyinSelectionBridge } from "@/features/reader/components/PinyinSelectionBridge";

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Home.page" });

 return {
  title: t("title"),
  description: "A focused workspace for learning Chinese.",
  manifest: "/manifest.webmanifest",
  icons: {
   icon: [
    { url: "/favicon.svg?v=b193e57a", type: "image/svg+xml", sizes: "any" },
    { url: "/icon/32.png", type: "image/png", sizes: "32x32" },
   ],
   shortcut: "/favicon.svg?v=b193e57a",
   apple: { url: "/apple-icon/180.png", type: "image/png", sizes: "180x180" },
  },
 };
}

export function generateStaticParams() {
 if (process.env.NODE_ENV === "development") return [];

 return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
 const locale = await resolveRouteLocale(params);
 const timeZone = await getTimeZone();
 const tAuth = await getTranslations("Auth");

 return (
  <html
   lang={locale}
   data-theme="light"
   data-theme-mode="system"
   data-palette="editorial"
   suppressHydrationWarning
   className="font-sans"
  >
   <head>
    <script dangerouslySetInnerHTML={{ __html: STUDY_START_SCRIPT }} />
    <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
   </head>
   <body className="antialiased">
    <svg aria-hidden="true" className="hidden">
     <defs>
      <symbol
       id="hz-icon-volume2"
       viewBox="0 0 24 24"
       fill="none"
       stroke="currentColor"
       strokeWidth="2"
       strokeLinecap="round"
       strokeLinejoin="round"
      >
       <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
       <path d="M16 9a5 5 0 0 1 0 6" />
       <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />
      </symbol>
     </defs>
    </svg>
    <dialog
     id={accountTransitionId}
     className="account-transition"
     closedby="none"
     aria-label={tAuth("transitionPending")}
    >
     <div aria-hidden="true" data-account-artwork="" />
     <Typography as="p" role="status" className="sr-only">
      {tAuth("transitionPending")}
     </Typography>
    </dialog>
    <AppIntlProvider locale={locale} timeZone={timeZone}>
     <ThemeProvider>
      <TooltipProvider>
       <QueryProvider>
        <PwaServiceWorker />
        <AutoSyncReconnectBridge />
        <PinyinSelectionBridge />
        <MandarinTtsProvider>{children}</MandarinTtsProvider>
       </QueryProvider>
       <AppToaster />
      </TooltipProvider>
     </ThemeProvider>
    </AppIntlProvider>
   </body>
  </html>
 );
}
