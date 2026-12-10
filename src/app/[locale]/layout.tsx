import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import "../globals.css";
import "../theme-palettes.css";
import "../surface-system.css";
import "../responsive-system.css";
import { Typography } from "@/components/ui/display/typography";
import { ThemeProvider } from "@/components/layout/theme/ThemeProvider";
import { AppToaster } from "@/components/layout/runtime/AppToaster";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { TooltipProvider } from "@/components/ui/overlays/tooltip";
import { MandarinTtsProvider } from "@/features/speech/MandarinTtsProvider";
import { routing } from "@/i18n/routing";
import { DEFAULT_UI_STYLE, THEME_BOOTSTRAP_SCRIPT } from "@/components/layout/theme/theme-contract";

import { PwaServiceWorkerRetirement } from "@/components/layout/runtime/PwaServiceWorkerRetirement";
import { AutoSyncReconnectBridge } from "@/features/hanzihome/components/layout/AutoSyncReconnectBridge";
import { PinyinSelectionBridge } from "@/features/reader/components/PinyinSelectionBridge";

const accountArtworkPath = join(process.cwd(), "public", "zhuo-account.svg");
const accountArtwork = existsSync(accountArtworkPath)
 ? readFileSync(accountArtworkPath, "utf8")
 : null;

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
 const { locale } = await params;
 if (!hasLocale(routing.locales, locale)) notFound();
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
 const { locale } = await params;

 if (!hasLocale(routing.locales, locale)) notFound();

 setRequestLocale(locale);
 const messages = await getMessages();
 const tAuth = await getTranslations("Auth");

 return (
  <html
   lang={locale}
   data-theme="light"
   data-theme-mode="system"
   data-palette="editorial"
   data-ui-style={DEFAULT_UI_STYLE}
   suppressHydrationWarning
   className="font-sans"
  >
   <head>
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
    {accountArtwork ? (
     <dialog
      id="zhuo-account-transition"
      className="account-transition"
      closedby="none"
      aria-label={tAuth("transitionPending")}
     >
      <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: accountArtwork }} />
      <Typography as="p" role="status" className="sr-only">
       {tAuth("transitionPending")}
      </Typography>
     </dialog>
    ) : null}
    <NextIntlClientProvider locale={locale} messages={messages}>
     <ThemeProvider>
      <TooltipProvider>
       <QueryProvider>
        <PwaServiceWorkerRetirement />
        <AutoSyncReconnectBridge />
        <PinyinSelectionBridge />
        <MandarinTtsProvider>{children}</MandarinTtsProvider>
       </QueryProvider>
       <AppToaster />
      </TooltipProvider>
     </ThemeProvider>
    </NextIntlClientProvider>
   </body>
  </html>
 );
}
