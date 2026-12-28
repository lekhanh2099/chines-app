"use client";

import { PictureInPicture2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Card } from "@/components/ui/layout/card";
import type { DictationSource } from "@/features/hanzihome/practice/translation-practice";
import { VoiceSettingsDialog } from "@/features/speech/VoiceSettingsDialog";

const VOCAB_SOURCE_ID = "vocab";

/** Title, practice section picker, recording/TTS state and voice tools of lesson dictation. */
export function LessonDictationHeader({
 sources,
 selectedSource,
 lessonTitle,
 hasRecording,
 isPipActive,
 onSelectSource,
 onOpenPip,
}: {
 sources: readonly DictationSource[];
 selectedSource: DictationSource;
 lessonTitle: string;
 hasRecording: boolean;
 isPipActive: boolean;
 onSelectSource: (sourceId: string) => void;
 onOpenPip?: () => void;
}) {
 const t = useTranslations("Dictation.lesson");
 const isVocab = selectedSource.id === VOCAB_SOURCE_ID;

 return (
  <Card variant="section" padding="md" className="grid grid-cols-1 gap-3">
   <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
    <div className="grid min-w-0 gap-1">
     <Typography variant="overline" tone="accent" clamp="one">
      {lessonTitle ? `${t("overline")} · ${lessonTitle}` : t("overline")}
     </Typography>
     <Typography as="h2" variant="sectionTitle">
      {selectedSource.label}
     </Typography>
     <Typography variant="bodySmall" tone="muted" className="max-sm:hidden">
      {isVocab ? t("vocabHelp") : t("sentenceHelp")}
     </Typography>
    </div>
    <div className="flex flex-wrap items-center gap-2">
     <Badge casing="natural">
      {isVocab
       ? t("vocabBadge", { count: selectedSource.entries.length })
       : t("sentenceBadge", { count: selectedSource.entries.length })}
     </Badge>
     <Badge variant={hasRecording ? "accent" : "default"} casing="natural">
      {hasRecording ? t("recording") : t("tts")}
     </Badge>
     <VoiceSettingsDialog />
     {onOpenPip ? (
      <Button
       type="button"
       variant={isPipActive ? "active" : "outline"}
       size="compact"
       onClick={onOpenPip}
      >
       <PictureInPicture2 data-icon="inline-start" aria-hidden="true" />
       {isPipActive ? t("pipActive") : t("openPip")}
      </Button>
     ) : null}
    </div>
   </div>
   <Select value={selectedSource.id} onValueChange={onSelectSource}>
    <SelectTrigger width="full" aria-label={t("sectionAria")}>
     <SelectValue />
    </SelectTrigger>
    <SelectContent>
     <SelectGroup>
      {sources.map((source) => (
       <SelectItem key={source.id} value={source.id}>
        {t("sectionOption", { label: source.label, count: source.entries.length })}
       </SelectItem>
      ))}
     </SelectGroup>
    </SelectContent>
   </Select>
  </Card>
 );
}
