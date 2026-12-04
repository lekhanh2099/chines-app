import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withWorkflow } from "workflow/next";

import { appLocales } from "./src/i18n/config";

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
 outputFileTracingIncludes: {
  "/\\[locale\\]{,/**}": ["./public/zhuo-account.svg"],
 },
 turbopack: {
  root: process.cwd(),
 },
 experimental: {
  useTypeScriptCli: false,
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
