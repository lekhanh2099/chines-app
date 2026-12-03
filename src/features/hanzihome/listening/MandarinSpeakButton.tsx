"use client";

import { useTranslations } from "next-intl";

import { Square } from "lucide-react";

import { Button } from "@/components/ui/actions/button";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { cn } from "@/lib/utils";

import { useMandarinTtsControls } from "@/features/speech/MandarinTtsProvider";

export function MandarinSpeakButton({
 text,
 className,
 actionLabel,
 touchTarget = false,
 segments,
 activeOverride,
 disabled = false,
 onStart,
 onStop,
 onFinish,
}: {
 text: string;
 className?: string;
 actionLabel?: string;
 touchTarget?: boolean;
 segments?: readonly string[];
 activeOverride?: boolean;
 disabled?: boolean;
 onStart?: () => void;
 onStop?: () => void;
 onFinish?: () => void;
}) {
 const t = useTranslations("TtsStudio");
 const tts = useMandarinTtsControls();
 const isCoarsePointer = useCoarsePointer();
 const normalizedText = text.trim();
 const normalizedSegments = (segments ?? [normalizedText])
  .map((segment) => segment.trim())
  .filter(Boolean);
 const requestText = normalizedSegments.join("\n");
 const requestActive = (tts.isSpeaking || tts.isLoading) && tts.speakingRequestText === requestText;
 const active = activeOverride ?? requestActive;
 const unavailable = !requestText;
 const accessibleLabel = active
  ? t("stopReading")
  : actionLabel || t("readChinese", { text: normalizedText });

 return (
  <Button
   type="button"
   variant={active ? "active" : actionLabel ? "outline" : "ghost"}
   size={actionLabel ? "toolbar" : touchTarget || isCoarsePointer ? "icon" : "icon-xs"}
   className={cn("shrink-0", className)}
   disabled={disabled || (!active && unavailable)}
   title={disabled ? t("disabledReading") : unavailable ? t("noReadingContent") : undefined}
   aria-label={accessibleLabel}
   aria-pressed={active}
   onClick={() => {
    if (active) {
     tts.stop();
     onStop?.();
     return;
    }

    onStart?.();
    tts.speakSequence(normalizedSegments, onFinish);
   }}
  >
   {active ? (
    <Square />
   ) : (
    <svg aria-hidden="true" className="lucide lucide-volume-2" viewBox="0 0 24 24">
     <use href="#hz-icon-volume2" />
    </svg>
   )}
   {actionLabel ? (
    <span className="hidden sm:inline">{active ? t("stop") : actionLabel}</span>
   ) : null}
  </Button>
 );
}
