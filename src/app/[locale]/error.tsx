"use client";

import { useTranslations } from "next-intl";

import { AppErrorFallback } from "@/components/layout/feedback/AppErrorFallback";
import { useRouter } from "@/i18n/navigation";

export default function LocaleError({
 error,
 retry,
 reset,
}: {
 error: Error & { digest?: string };
 retry?: () => void;
 reset: () => void;
}) {
 const t = useTranslations("Common.errorBoundary");
 const router = useRouter();

 const handleRetry = () => {
  if (retry) {
   retry();
   return;
  }
  reset();
 };

 return (
  <AppErrorFallback
   fullScreen
   title={t("title")}
   description={t("description")}
   retryLabel={t("retry")}
   backLabel={t("back")}
   homeLabel={t("home")}
   digestText={error.digest ? t("digestLabel", { digest: error.digest }) : undefined}
   onRetry={handleRetry}
   onBack={() => router.back()}
   onHome={() => router.push("/")}
  />
 );
}
