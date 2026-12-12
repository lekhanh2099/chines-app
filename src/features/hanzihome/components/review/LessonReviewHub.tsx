"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import {
 Headphones,
 Languages,
 Layers,
 PenLine,
 PictureInPicture2,
 TextCursorInput,
} from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/actions/button";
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
  availableModes.push({
   key: "flashcard",
   label: t("vocabReview.modeFlashcard"),
   compactLabel: t("vocabReview.flashcardShort"),
   icon: Layers,
  });
 }
 if (hasWordDictation) {
  availableModes.push({
   key: "word-dictation",
   label: t("vocabReview.modeWordDictation"),
   icon: PenLine,
  });
 }
 if (hasDrills) {
  availableModes.push({
   key: "drills",
   label: t("vocabReview.modeDrills"),
   compactLabel: t("vocabReview.drillsShort"),
   icon: TextCursorInput,
  });
 }
 if (hasTranslation) {
  availableModes.push({ key: "translation", label: t("tabs.translation"), icon: Languages });
 }
 if (hasDictation) {
  availableModes.push({ key: "dictation", label: t("tabs.dictation"), icon: Headphones });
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

 const selected = availableModes.find((item) => item.key === activeMode);
 const ModeIcon = selected?.icon;
 const countLabel =
  activeMode === "dictation" && dictationCount > 0
   ? t("vocabReview.sentenceCount", { count: dictationCount })
   : activeMode === "translation" && translationCount > 0
     ? t("vocabReview.passageCount", { count: translationCount })
     : (activeMode === "flashcard" || activeMode === "word-dictation") && hasVocab
       ? t("vocabCount", { count: vocabItems.length })
       : null;
 const pipLabel = isPipOpen ? t("vocabReview.pipActive") : t("vocabReview.pipButton");

 return (
  <div data-textbook-document className="grid w-full min-w-0 gap-3">
   <div className="@container/review flex min-w-0 items-center gap-2">
    {availableModes.length > 1 ? (
     <>
      <div className="min-w-0 flex-1 @3xl/review:hidden">
       <Select
        value={activeMode}
        onValueChange={(value) => {
         const parsed = lessonReviewModeSchema.safeParse(value);
         if (parsed.success) handleSelectMode(parsed.data);
        }}
       >
        <SelectTrigger
         size="sm"
         variant="outline"
         width="full"
         aria-label={t("vocabReview.modeLabel")}
        >
         <SelectValue>
          {ModeIcon ? <ModeIcon /> : null}
          {selected?.compactLabel ?? selected?.label}
         </SelectValue>
        </SelectTrigger>
        <SelectContent align="start">
         <SelectGroup>
          {availableModes.map(({ key, label, icon: Icon }) => (
           <SelectItem key={key} value={key}>
            {Icon ? <Icon /> : null}
            {label}
           </SelectItem>
          ))}
         </SelectGroup>
        </SelectContent>
       </Select>
      </div>
      <div className="hidden min-w-0 @3xl/review:flex">
       <SegmentedControl<LessonReviewMode>
        value={activeMode}
        items={availableModes}
        onChange={handleSelectMode}
        layout="wrap"
        className="w-auto"
        aria-label={t("vocabReview.modeLabel")}
       />
      </div>
     </>
    ) : (
     <Typography variant="label" clamp="one" className="min-w-0">
      {selected?.label}
     </Typography>
    )}
    <div className="ml-auto flex shrink-0 items-center gap-2 @lg/review:gap-3">
     {countLabel ? (
      <Typography
       variant="caption"
       tone="secondary"
       className={
        availableModes.length === 5
         ? "tabular-nums @3xl/review:hidden @4xl/review:block"
         : "tabular-nums"
       }
       title={
        activeMode === "flashcard"
         ? t("vocabReview.title", { count: vocabItems.length })
         : undefined
       }
      >
       {countLabel}
      </Typography>
     ) : null}
     {canOpenPip && pip ? (
      <Button
       type="button"
       variant={isPipOpen ? "active" : "outline"}
       size="toolbar"
       onClick={() => pip.onToggle(resolvedPipMode())}
       aria-label={pipLabel}
       aria-pressed={isPipOpen}
       title={pipLabel}
      >
       <PictureInPicture2 />
       <span className="hidden @xs/review:inline @3xl/review:hidden @5xl/review:inline">
        {t("vocabReview.pipShort")}
       </span>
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
