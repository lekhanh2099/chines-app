"use client";

import { ClipboardPaste, KeyRound, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Card } from "@/components/ui/layout/card";
import { Link } from "@/i18n/navigation";

import { useDesktopLayout } from "../hooks/useDesktopLayout";

/**
 * Beside the video while it has no sentences yet: the app is fetching or transcribing them,
 * or that failed and says why. Free practice under the video keeps working meanwhile.
 */
export function ShadowingNoScriptPanel({
 isLoadingCaptions,
 aiPending,
 aiError,
 isLongVideo,
 onOpenManualDialog,
 onGenerate,
}: {
 isLoadingCaptions: boolean;
 aiPending: boolean;
 aiError: string;
 isLongVideo: boolean;
 onOpenManualDialog: () => void;
 onGenerate: () => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const buttonSize = useDesktopLayout() ? "toolbar" : "touch";

 if (isLoadingCaptions) {
  return (
   <Card variant="default" padding="lg" className="flex min-w-0 items-center justify-center">
    <AppLoading variant="inline" label={t("noScript.loadingCaptions")} />
   </Card>
  );
 }

 return (
  <Card variant="default" padding="lg" className="flex min-w-0 flex-col justify-between gap-4">
   <div className="grid min-w-0 gap-2.5" aria-live="polite">
    <Typography as="h2" variant="cardTitle">
     {aiError ? t("noScript.title") : t("noScript.transcribingTitle")}
    </Typography>
    <Typography as="p" variant="bodySmall" tone="secondary">
     {aiError ? t("noScript.failedReason") : t("noScript.transcribingDescription")}
    </Typography>
    {aiError ? (
     <Typography as="p" variant="caption" tone="muted" role="alert">
      {aiError}
     </Typography>
    ) : null}
    {isLongVideo ? (
     <Typography as="p" variant="caption" tone="muted">
      {t("noScript.longVideoNote")}
     </Typography>
    ) : null}
    {aiPending ? <AppLoading variant="inline" label={t("ai.transcribing")} /> : null}
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     {aiError ? (
      <>
       <Button type="button" size={buttonSize} disabled={aiPending} onClick={onGenerate}>
        <RefreshCw data-icon="inline-start" aria-hidden="true" />
        {t("noScript.retryTranscribe")}
       </Button>
       <Button variant="outline" size={buttonSize} asChild>
        <Link href="/settings?section=ai&panel=providers" prefetch={false}>
         <KeyRound data-icon="inline-start" aria-hidden="true" />
         {t("noScript.openKeySettings")}
        </Link>
       </Button>
      </>
     ) : null}
     <Button type="button" variant="outline" size={buttonSize} onClick={onOpenManualDialog}>
      <ClipboardPaste data-icon="inline-start" aria-hidden="true" />
      {t("noScript.pasteShort")}
     </Button>
    </div>
   </div>
   <Typography as="p" variant="caption" tone="muted">
    {t("noScript.whileWaiting")}
   </Typography>
  </Card>
 );
}
