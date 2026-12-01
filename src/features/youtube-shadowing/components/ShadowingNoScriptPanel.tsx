"use client";

import { Captions, ClipboardPaste, RefreshCw, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";

export const noScriptPanelVariantSchema = z.enum(["no-captions", "fetch-error"]);
type NoScriptPanelVariant = z.infer<typeof noScriptPanelVariantSchema>;

export function ShadowingNoScriptPanel({
 variant,
 errorCode = "",
 availableLanguages,
 onOpenManualDialog,
 onRetry,
 aiPending,
 aiError,
 onGenerate,
}: {
 variant: NoScriptPanelVariant;
 errorCode?: string;
 availableLanguages: string[];
 onOpenManualDialog: () => void;
 onRetry?: () => void;
 aiPending: boolean;
 aiError: string;
 onGenerate?: () => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const isFetchError = variant === noScriptPanelVariantSchema.enum["fetch-error"];

 const description = isFetchError
  ? errorCode === "YOUTUBE_BLOCKED"
   ? t("noScript.blockedDescription")
   : t("noScript.fetchFailedDescription")
  : t("noScript.noCaptionsDescription");

 return (
  <Card variant="section" padding="lg" className="grid min-w-0 gap-4">
   <div className="flex min-w-0 items-start gap-3">
    <IconTile tone="accent" size="md">
     <Captions aria-hidden="true" />
    </IconTile>
    <div className="grid min-w-0 gap-1">
     <Typography as="h2" variant="sectionTitle">
      {isFetchError ? t("noScript.fetchErrorTitle") : t("noScript.title")}
     </Typography>
     <Typography as="p" variant="bodySmall" tone="secondary">
      {onGenerate ? t("ai.description") : description}
     </Typography>
     {!isFetchError && availableLanguages.length > 0 ? (
      <Typography as="p" variant="bodySmall" tone="muted">
       {t("noScript.availableLanguages", { languages: availableLanguages.join(", ") })}
      </Typography>
     ) : null}
    </div>
   </div>

   <div className="flex flex-wrap items-center gap-2">
    {onGenerate ? (
     <Button
      type="button"
      variant="default"
      disabled={aiPending}
      aria-busy={aiPending}
      onClick={onGenerate}
     >
      <Sparkles data-icon="inline-start" aria-hidden="true" />
      {aiPending ? t("ai.transcribing") : t("ai.transcribe")}
     </Button>
    ) : null}
    <Button
     type="button"
     variant={onGenerate ? "outline" : "default"}
     disabled={aiPending}
     onClick={onOpenManualDialog}
    >
     <ClipboardPaste data-icon="inline-start" aria-hidden="true" />
     {t("noScript.pasteScript")}
    </Button>
    {isFetchError && onRetry ? (
     <Button type="button" variant="secondary" onClick={onRetry}>
      <RefreshCw data-icon="inline-start" aria-hidden="true" />
      {t("noScript.retry")}
     </Button>
    ) : null}
   </div>

   {aiError ? (
    <Typography as="p" variant="bodySmall" tone="warning" role="alert">
     {aiError}
    </Typography>
   ) : null}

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
