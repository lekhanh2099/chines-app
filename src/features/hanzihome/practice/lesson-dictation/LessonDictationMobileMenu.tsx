"use client";

import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import {
 DropdownMenu,
 DropdownMenuCheckboxItem,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuSeparator,
 DropdownMenuSub,
 DropdownMenuSubContent,
 DropdownMenuSubTrigger,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";

import { DICTATION_PLAYBACK_RATES, LessonDictationMode } from "./lesson-dictation-model";
import type { useDictationTtsPrefetch } from "./useDictationTtsPrefetch";
import type { LessonDictationPlayback } from "./useLessonDictationPlayback";

/** Phone-only menu holding the player's secondary options, so the bar keeps one row of buttons. */
export function LessonDictationMobileMenu({
 mode,
 playback,
 ttsPrefetch,
 onModeChange,
}: {
 mode: LessonDictationMode;
 playback: LessonDictationPlayback;
 ttsPrefetch: ReturnType<typeof useDictationTtsPrefetch>;
 onModeChange: (mode: LessonDictationMode) => void;
}) {
 const t = useTranslations("Dictation.lesson");
 const sentenceMode = mode === LessonDictationMode.Sentence;

 return (
  <DropdownMenu>
   <DropdownMenuTrigger asChild>
    <Button type="button" size="icon-toolbar" variant="outline" aria-label={t("playerOptions")}>
     <SlidersHorizontal aria-hidden="true" />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent align="end" side="top">
    <DropdownMenuLabel>{t("modeAria")}</DropdownMenuLabel>
    <DropdownMenuRadioGroup
     value={mode}
     onValueChange={(value) =>
      onModeChange(
       value === LessonDictationMode.Passage
        ? LessonDictationMode.Passage
        : LessonDictationMode.Sentence,
      )
     }
    >
     <DropdownMenuRadioItem value={LessonDictationMode.Sentence}>
      {t("sentenceMode")}
     </DropdownMenuRadioItem>
     <DropdownMenuRadioItem value={LessonDictationMode.Passage}>
      {t("passageMode")}
     </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
    <DropdownMenuSeparator />
    <DropdownMenuCheckboxItem
     checked={sentenceMode ? playback.loop : playback.pauseAfterSentence}
     onCheckedChange={sentenceMode ? playback.toggleLoop : playback.togglePauseAfterSentence}
    >
     {sentenceMode ? t("loop") : t("pauseAfter")}
    </DropdownMenuCheckboxItem>
    <DropdownMenuSub>
     <DropdownMenuSubTrigger>
      {`${t("rateAria")} · ${t("rateValue", { rate: playback.rate })}`}
     </DropdownMenuSubTrigger>
     <DropdownMenuSubContent>
      <DropdownMenuRadioGroup
       value={String(playback.rate)}
       onValueChange={(value) => playback.changeRate(Number(value))}
      >
       {DICTATION_PLAYBACK_RATES.map((rate) => (
        <DropdownMenuRadioItem key={rate} value={String(rate)}>
         {t("rateValue", { rate })}
        </DropdownMenuRadioItem>
       ))}
      </DropdownMenuRadioGroup>
     </DropdownMenuSubContent>
    </DropdownMenuSub>
    {ttsPrefetch.total > 0 ? (
     <>
      <DropdownMenuSeparator />
      <DropdownMenuItem
       disabled={ttsPrefetch.running || ttsPrefetch.ready}
       onSelect={ttsPrefetch.start}
      >
       {ttsPrefetch.running
        ? t("prefetchRunning", { done: ttsPrefetch.done, total: ttsPrefetch.total })
        : ttsPrefetch.ready
          ? t("prefetchReady")
          : t("prefetch", { count: ttsPrefetch.total })}
      </DropdownMenuItem>
     </>
    ) : null}
   </DropdownMenuContent>
  </DropdownMenu>
 );
}
