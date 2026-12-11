"use client";

import type { PointerEvent } from "react";
import { Lightbulb, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";

import { LessonDictationMobileMenu } from "./LessonDictationMobileMenu";
import type { LessonDictationMode } from "./lesson-dictation-model";
import type { useDictationTtsPrefetch } from "./useDictationTtsPrefetch";
import type { LessonDictationPlayback } from "./useLessonDictationPlayback";

/** Keeps the answer box focused, so the on-screen keyboard stays up. */
const keepFocus = (event: PointerEvent<HTMLButtonElement>) => event.preventDefault();

/** What the main button of the room bar does for the current sentence. */
export enum DictationRoomStep {
 None = "none",
 Check = "check",
 Edit = "edit",
 Next = "next",
}

/**
 * The single control row at the bottom of the dictation room. It is the same
 * whether or not the phone keyboard is up, so the room keeps one layout.
 */
export function DictationRoomBar({
 index,
 total,
 mode,
 playback,
 ttsPrefetch,
 hintVisible,
 step,
 canCheck,
 onModeChange,
 onPrevious,
 onNext,
 onToggleHint,
 onCheck,
 onEdit,
}: {
 index: number;
 total: number;
 mode: LessonDictationMode;
 playback: LessonDictationPlayback;
 ttsPrefetch: ReturnType<typeof useDictationTtsPrefetch>;
 hintVisible: boolean;
 step: DictationRoomStep;
 canCheck: boolean;
 onModeChange: (mode: LessonDictationMode) => void;
 onPrevious: () => void;
 onNext: () => void;
 onToggleHint: () => void;
 onCheck: () => void;
 onEdit: () => void;
}) {
 const t = useTranslations("Dictation.lesson");

 return (
  <div className="sticky bottom-0 z-20 order-last hidden min-w-0 items-center gap-1 border-t border-border-subtle bg-background py-1.5 in-data-[room=open]:flex">
   <LessonDictationMobileMenu
    mode={mode}
    playback={playback}
    ttsPrefetch={ttsPrefetch}
    onModeChange={onModeChange}
   />
   <div className="flex min-w-0 flex-1 items-center justify-center gap-0.5">
    <Button
     type="button"
     size="icon-toolbar"
     variant="ghost"
     aria-label={t("previous")}
     disabled={index === 0}
     onPointerDown={keepFocus}
     onClick={onPrevious}
    >
     <SkipBack aria-hidden="true" />
    </Button>
    <Button
     type="button"
     size="icon-toolbar"
     variant="ghost"
     aria-label={playback.isPlaying ? t("pause") : t("play")}
     onPointerDown={keepFocus}
     onClick={playback.togglePlayback}
    >
     {playback.isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
    </Button>
    <Button
     type="button"
     size="icon-toolbar"
     variant="ghost"
     aria-label={t("replay")}
     onPointerDown={keepFocus}
     onClick={playback.replay}
    >
     <RotateCcw aria-hidden="true" />
    </Button>
    <Button
     type="button"
     size="icon-toolbar"
     variant="ghost"
     aria-label={t("next")}
     disabled={index >= total - 1}
     onPointerDown={keepFocus}
     onClick={onNext}
    >
     <SkipForward aria-hidden="true" />
    </Button>
    <Button
     type="button"
     size="icon-toolbar"
     variant={hintVisible ? "active" : "ghost"}
     aria-label={hintVisible ? t("hideHint") : t("showHint")}
     aria-pressed={hintVisible}
     onPointerDown={keepFocus}
     onClick={onToggleHint}
    >
     <Lightbulb aria-hidden="true" />
    </Button>
   </div>
   {step === DictationRoomStep.None ? null : (
    <Button
     type="button"
     size="toolbar"
     variant="default"
     disabled={step === DictationRoomStep.Check && !canCheck}
     onClick={
      step === DictationRoomStep.Check ? onCheck : step === DictationRoomStep.Next ? onNext : onEdit
     }
    >
     {step === DictationRoomStep.Check
      ? t("check")
      : step === DictationRoomStep.Next
        ? t("nextSentence")
        : t("editAgain")}
    </Button>
   )}
  </div>
 );
}
