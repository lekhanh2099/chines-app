"use client";

import { Captions, ClipboardPaste, KeyRound, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Card } from "@/components/ui/layout/card";
import { Link } from "@/i18n/navigation";

/**
 * Shown while a video has no sentences yet: the app is transcribing it, or that failed.
 * Pasting a script always stays available, so the video never becomes a dead end.
 */
export function ShadowingNoScriptPanel({
 aiPending,
 aiError,
 isLongVideo,
 onOpenManualDialog,
 onRetryCaptions,
 onGenerate,
}: {
 aiPending: boolean;
 aiError: string;
 isLongVideo: boolean;
 onOpenManualDialog: () => void;
 onRetryCaptions: () => void;
 onGenerate: () => void;
}) {
 const t = useTranslations("YoutubeShadowing");

 return (
  <Card variant="section" padding="lg" className="grid min-w-0 gap-4">
   <div className="flex min-w-0 items-start gap-3">
    <IconTile tone={aiError ? "warning" : "accent"} size="md">
     <Captions aria-hidden="true" />
    </IconTile>
    <div className="grid min-w-0 gap-1" aria-live="polite">
     <Typography as="h2" variant="sectionTitle">
      {aiError ? t("noScript.failedTitle") : t("noScript.transcribingTitle")}
     </Typography>
     <Typography
      as="p"
      variant="bodySmall"
      tone={aiError ? "warning" : "secondary"}
      role={aiError ? "alert" : undefined}
     >
      {aiError || t("noScript.transcribingDescription")}
     </Typography>
     {isLongVideo ? (
      <Typography as="p" variant="bodySmall" tone="muted">
       {t("noScript.longVideoNote")}
      </Typography>
     ) : null}
    </div>
   </div>

   {aiPending ? <AppLoading variant="inline" label={t("ai.transcribing")} /> : null}

   <div className="flex flex-wrap items-center gap-2">
    {aiError ? (
     <>
      <Button type="button" disabled={aiPending} onClick={onGenerate}>
       <RefreshCw data-icon="inline-start" aria-hidden="true" />
       {t("noScript.retry")}
      </Button>
      <Button variant="outline" asChild>
       <Link href="/settings?section=ai&panel=providers" prefetch={false}>
        <KeyRound data-icon="inline-start" aria-hidden="true" />
        {t("noScript.openKeySettings")}
       </Link>
      </Button>
     </>
    ) : null}
    <Button type="button" variant="outline" onClick={onOpenManualDialog}>
     <ClipboardPaste data-icon="inline-start" aria-hidden="true" />
     {t("noScript.pasteScript")}
    </Button>
    {aiError ? (
     <Button type="button" variant="ghost" onClick={onRetryCaptions}>
      {t("noScript.retryCaptions")}
     </Button>
    ) : null}
   </div>

   <details>
    <summary className="cursor-pointer">
     <Typography as="span" variant="caption" tone="secondary">
      {t("noScript.guideTitle")}
     </Typography>
    </summary>
    <Typography as="p" variant="bodySmall" tone="secondary" className="py-2">
     {t("noScript.guideSteps")}
    </Typography>
   </details>
  </Card>
 );
}
