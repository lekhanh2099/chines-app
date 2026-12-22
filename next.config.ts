import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withWorkflow } from "workflow/next";

import { appLocales } from "./src/i18n/config";
import { textbookLessonTabs } from "./src/lib/textbook-address";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const legacyHanziHomeRedirects = [
 ["/hanzihome/vocab/review", "/vocab/review"],
 ["/hanzihome/vocab", "/vocab"],
 ["/hanzihome/grammar", "/grammar"],
 ["/hanzihome/html-artifacts", "/html-artifacts"],
] as const;

const nextConfig: NextConfig = {
 devIndicators: false,
 allowedDevOrigins: ["127.0.0.1"],
 serverExternalPackages: ["@andresaya/edge-tts"],
 turbopack: {
  root: process.cwd(),
 },
 experimental: {
  useTypeScriptCli: false,
 },
 async rewrites() {
  return {
   beforeFiles: [
    {
     // A lesson that is loaded with an open tab, such as after a reload, shows that tab from the
     // start. Links inside the app never come here: the browser switches tabs in the lesson page.
     source: "/:locale/:area(hsk|skills|textbooks)/:book/:lesson(\\d+)",
     has: [{ type: "query", key: "tab", value: `(?<tab>${textbookLessonTabs.join("|")})` }],
     missing: [{ type: "header", key: "rsc" }],
     destination: "/:locale/:area/:book/:lesson/:tab",
    },
   ],
  };
 },
 async redirects() {
  return [
   ...legacyHanziHomeRedirects.map(([source, destination]) => ({
    source,
    destination,
    permanent: true,
   })),
   ...appLocales.flatMap((locale) =>
    legacyHanziHomeRedirects.map(([source, destination]) => ({
     source: `/${locale}${source}`,
     destination: `/${locale}${destination}`,
     permanent: true,
    })),
   ),
  ];
 },
};

export default withWorkflow(withNextIntl(nextConfig));
