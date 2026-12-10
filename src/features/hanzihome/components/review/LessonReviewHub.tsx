"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { PictureInPicture2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import {
 SegmentedControl,
 type SegmentedControlItem,
} from "@/components/ui/forms/segmented-control";
import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Card } from "@/components/ui/layout/card";
import { FastSpeechSuspendedContext } from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import type { UniversalAmbientPipProps, UniversalPipMode } from "./UniversalAmbientPip";

const UniversalAmbientPip = dynamic(
 () => import("./UniversalAmbientPip").then((module) => module.UniversalAmbientPip),
 { loading: () => <AppLoading variant="section" /> },
);

export const lessonReviewModeSchema = z.enum([
 "flashcard",
 "word-dictation",
 "drills",
 "translation",
 "dictation",
]);
export type LessonReviewMode = z.output<typeof lessonReviewModeSchema>;

export type LessonReviewPipControls = {
 readonly isOpen: boolean;
 readonly onToggle: (mode: UniversalPipMode) => void;
 readonly onClose: () => void;
};

export type LessonReviewHubProps = {
 readonly lessonTitle: string;
 readonly mode?: LessonReviewMode;
 readonly initialMode?: LessonReviewMode;
 readonly onModeChange?: (mode: LessonReviewMode) => void;
 readonly vocabItems?: UniversalAmbientPipProps["vocabItems"];
 readonly sentenceDictationItems?: UniversalAmbientPipProps["sentenceDictationItems"];
 readonly grammarItems?: UniversalAmbientPipProps["grammarItems"];
 readonly practiceItems?: UniversalAmbientPipProps["practiceItems"];
 readonly flashcardContent?: ReactNode;
 readonly drillsContent?: ReactNode;
 readonly translationContent?: ReactNode;
 readonly dictationContent?: ReactNode;
 readonly translationCount?: number;
 readonly dictationCount?: number;
 readonly pip?: LessonReviewPipControls;
};

/**
 * Unified Review tab workspace shared across textbooks, HanziHome courses, and Daily Reading.
 * Only renders review modes whose underlying content is present; hides itself when empty.
 */
export function LessonReviewHub({
 lessonTitle,
 mode: controlledMode,
 initialMode = "flashcard",
 onModeChange,
 vocabItems = [],
 sentenceDictationItems = [],
 grammarItems = [],
 practiceItems = [],
 flashcardContent,
 drillsContent,
 translationContent,
 dictationContent,
 translationCount = 0,
 dictationCount = 0,
 pip,
}: LessonReviewHubProps) {
 const t = useTranslations("BusinessChinese");
 const [uncontrolledMode, setUncontrolledMode] = useState<LessonReviewMode>(initialMode);
 const requestedMode = controlledMode ?? uncontrolledMode;

 const hasVocab = vocabItems.length > 0;
 const hasFlashcard = flashcardContent !== undefined || hasVocab;
 const hasWordDictation = hasVocab;
 const hasDrills = drillsContent !== undefined;
 const hasTranslation = translationContent !== undefined;
 const hasDictation = dictationContent !== undefined;

 const availableModes: SegmentedControlItem<LessonReviewMode>[] = [];
 if (hasFlashcard) {
  availableModes.push({ key: "flashcard", label: t("vocabReview.modeFlashcard") });
 }
 if (hasWordDictation) {
  availableModes.push({ key: "word-dictation", label: t("vocabReview.modeWordDictation") });
 }
 if (hasDrills) {
  availableModes.push({ key: "drills", label: t("vocabReview.modeDrills") });
 }
 if (hasTranslation) {
  availableModes.push({ key: "translation", label: t("tabs.translation") });
 }
 if (hasDictation) {
  availableModes.push({ key: "dictation", label: t("tabs.dictation") });
 }

 if (availableModes.length === 0) {
  return null;
 }

 const activeMode: LessonReviewMode = availableModes.some((item) => item.key === requestedMode)
  ? requestedMode
  : (availableModes[0]?.key ?? "flashcard");

 const handleSelectMode = (nextMode: LessonReviewMode) => {
  if (onModeChange) {
   onModeChange(nextMode);
  } else {
   setUncontrolledMode(nextMode);
  }
 };

 const canOpenPip =
  pip !== undefined &&
  (vocabItems.length > 0 ||
   sentenceDictationItems.length > 0 ||
   grammarItems.length > 0 ||
   practiceItems.length > 0);

 const resolvedPipMode = (): UniversalPipMode => {
  if (activeMode === "word-dictation" && hasVocab) return "dictation";
  if (activeMode === "dictation") {
   if (sentenceDictationItems.length > 0) return "sentence-dictation";
   if (hasVocab) return "dictation";
  }
  if (activeMode === "drills" && practiceItems.length > 0) return "practice";
  if (activeMode === "translation" && sentenceDictationItems.length > 0 && !hasVocab) {
   return "sentence-dictation";
  }
  if (hasVocab) return "vocab";
  if (sentenceDictationItems.length > 0) return "sentence-dictation";
  if (grammarItems.length > 0) return "grammar";
  return "practice";
 };

 const isPipOpen = pip?.isOpen ?? false;
 const isInlinePipMode =
  (activeMode === "flashcard" && flashcardContent === undefined) || activeMode === "word-dictation";

 const summaryBadgeLabel =
  vocabItems.length > 0
   ? t("vocabReview.title", { count: vocabItems.length })
   : dictationCount > 0
     ? `${dictationCount} câu`
     : translationCount > 0
       ? `${translationCount} đoạn`
       : t("tabs.review");

 const activeModeLabel =
  availableModes.find((item) => item.key === activeMode)?.label ?? t("tabs.review");
 const compactCountLabel =
  vocabItems.length > 0
   ? `${vocabItems.length} từ`
   : dictationCount > 0
     ? `${dictationCount} câu`
     : translationCount > 0
       ? `${translationCount} đoạn`
       : null;

 return (
  <div data-textbook-document className="grid w-full min-w-0 gap-2.5 sm:gap-4">
   {/* Compact single-row mobile mode switcher */}
   <div className="flex min-w-0 items-center justify-between gap-2 sm:hidden">
    {availableModes.length > 1 ? (
     <div className="min-w-0 flex-1">
      <Select
       value={activeMode}
       onValueChange={(value) => {
        const parsed = lessonReviewModeSchema.safeParse(value);
        if (parsed.success) handleSelectMode(parsed.data);
       }}
      >
       <SelectTrigger size="sm" width="full" aria-label={t("tabs.review")}>
        <SelectValue placeholder={activeModeLabel}>{activeModeLabel}</SelectValue>
       </SelectTrigger>
       <SelectContent align="start">
        <SelectGroup>
         {availableModes.map((item) => (
          <SelectItem key={item.key} value={item.key}>
           {item.label}
          </SelectItem>
         ))}
        </SelectGroup>
       </SelectContent>
      </Select>
     </div>
    ) : (
     <Typography variant="label" weight="bold" clamp="one" className="min-w-0">
      {activeModeLabel}
     </Typography>
    )}
    {compactCountLabel ? (
     <Badge variant="accent" size="sm" casing="natural" className="shrink-0">
      {compactCountLabel}
     </Badge>
    ) : null}
   </div>

   {/* Full tablet / desktop review bar (single unified unframed toolbar language) */}
   <div className="hidden min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2 sm:flex">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     {availableModes.length > 1 ? (
      <SegmentedControl<LessonReviewMode>
       value={activeMode}
       items={availableModes}
       onChange={handleSelectMode}
       layout="wrap"
       unframed
       className="w-auto"
       aria-label={t("tabs.review")}
      />
     ) : (
      <Typography variant="label" weight="bold">
       {activeModeLabel}
      </Typography>
     )}
    </div>

    <div className="flex shrink-0 items-center gap-2">
     <Typography variant="caption" tone="muted" className="hidden lg:inline">
      {summaryBadgeLabel}
     </Typography>
     {canOpenPip && pip ? (
      <Button
       type="button"
       variant={isPipOpen ? "secondary" : "ghost"}
       size="toolbar"
       onClick={() => pip.onToggle(resolvedPipMode())}
       title={t("vocabReview.pipTooltip")}
      >
       <PictureInPicture2 data-icon="inline-start" />
       <span>{isPipOpen ? t("vocabReview.pipActive") : t("vocabReview.pipButton")}</span>
      </Button>
     ) : null}
    </div>
   </div>

   {activeMode === "drills" && hasDrills ? drillsContent : null}
   {activeMode === "translation" && hasTranslation ? translationContent : null}
   {activeMode === "dictation" && hasDictation ? dictationContent : null}
   {activeMode === "flashcard" && flashcardContent !== undefined ? flashcardContent : null}

   {isInlinePipMode ? (
    <>
     <div className="mx-auto w-full max-w-4xl" hidden={isPipOpen}>
      {/* Kept mounted to preserve progress, but muted while the same deck
          runs in the PiP/floating window so the two never read at once. */}
      <FastSpeechSuspendedContext.Provider value={isPipOpen}>
       <UniversalAmbientPip
        key={activeMode}
        initialMode={activeMode === "word-dictation" ? "dictation" : "vocab"}
        lessonTitle={lessonTitle}
        vocabItems={vocabItems}
        sentenceDictationItems={sentenceDictationItems}
        grammarItems={grammarItems}
        practiceItems={practiceItems}
        isInline
       />
      </FastSpeechSuspendedContext.Provider>
     </div>
     {isPipOpen && pip ? (
      <Card
       variant="subtle"
       padding="lg"
       className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-center"
      >
       <IconTile size="lg" tone="accent" className="mx-auto">
        <PictureInPicture2 />
       </IconTile>
       <div className="grid gap-1">
        <Typography variant="sectionTitle" weight="black">
         {t("vocabReview.pipActiveTitle")}
        </Typography>
        <Typography variant="bodySmall" tone="muted" className="max-w-md">
         {t("vocabReview.pipActiveDescription")}
        </Typography>
       </div>
       <Button type="button" variant="outline" size="compact" onClick={pip.onClose}>
        {t("vocabReview.pipReturn")}
       </Button>
      </Card>
     ) : null}
    </>
   ) : null}
  </div>
 );
}
