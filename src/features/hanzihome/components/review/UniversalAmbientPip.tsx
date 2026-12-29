"use client";

import { useMemo, useState, type ComponentProps } from "react";
import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import type { PipGrammarPoint } from "./pip-grammar-adapter";
import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";
import { AmbientPipFlashcard } from "./AmbientPipFlashcard";
import { AmbientPipDictationCard } from "./AmbientPipDictationCard";
import { AmbientPipGrammarCard } from "./AmbientPipGrammarCard";
import { AmbientPipExerciseRunner } from "./AmbientPipExerciseRunner";

export type UniversalPipMode =
 | "vocab"
 | "dictation"
 | "sentence-dictation"
 | "grammar"
 | "practice";

export type UniversalAmbientPipProps = {
 readonly initialMode?: UniversalPipMode;
 readonly lessonTitle?: string;
 readonly vocabItems?: readonly HanziHomeVocabItem[];
 readonly sentenceDictationItems?: readonly HanziHomeVocabItem[];
 readonly initialSentenceSectionId?: string;
 readonly grammarItems?: readonly PipGrammarPoint[];
 readonly practiceItems?: readonly UniversalExerciseItem[];
 readonly initialPracticeScope?: string;
 readonly onClose?: () => void;
 readonly isFloatingInApp?: boolean;
 readonly isInline?: boolean;
 readonly hideModeSwitcher?: boolean;
 readonly portalContainer?: ComponentProps<typeof SelectContent>["container"];
};

export function UniversalAmbientPip({
 initialMode = "vocab",
 lessonTitle = "Ôn tập bài học",
 vocabItems = [],
 sentenceDictationItems = [],
 initialSentenceSectionId,
 grammarItems = [],
 practiceItems = [],
 initialPracticeScope,
 onClose,
 isFloatingInApp = false,
 isInline = false,
 hideModeSwitcher,
 portalContainer,
}: UniversalAmbientPipProps) {
 const availableModes = useMemo(() => {
  const modes: { mode: UniversalPipMode; label: string; count: number }[] = [];
  if (vocabItems.length > 0) {
   modes.push({
    mode: "vocab",
    label: "Từ vựng",
    count: vocabItems.length,
   });
   modes.push({
    mode: "dictation",
    label: "Chép từ",
    count: vocabItems.length,
   });
  }
  if (sentenceDictationItems.length > 0) {
   modes.push({
    mode: "sentence-dictation",
    label: "Chép chính tả",
    count: sentenceDictationItems.length,
   });
  }
  if (grammarItems.length > 0) {
   modes.push({
    mode: "grammar",
    label: "Ngữ pháp",
    count: grammarItems.length,
   });
  }
  if (practiceItems.length > 0) {
   modes.push({
    mode: "practice",
    label: "Bài tập",
    count: practiceItems.length,
   });
  }
  return modes;
 }, [vocabItems.length, sentenceDictationItems.length, grammarItems.length, practiceItems.length]);

 const [userSelectedMode, setUserSelectedMode] = useState<UniversalPipMode | null>(null);

 const activeMode = useMemo<UniversalPipMode>(() => {
  if (userSelectedMode && availableModes.some((m) => m.mode === userSelectedMode)) {
   return userSelectedMode;
  }
  const isInitialAvailable = availableModes.some((m) => m.mode === initialMode);
  if (isInitialAvailable) return initialMode;
  return availableModes[0]?.mode ?? "vocab";
 }, [availableModes, initialMode, userSelectedMode]);

 const activeModeEntry = availableModes.find((m) => m.mode === activeMode);
 const activeModeLabel = activeModeEntry
  ? `${activeModeEntry.label} (${activeModeEntry.count})`
  : undefined;

 const shouldHideModeSwitcher = hideModeSwitcher ?? isInline;

 const modeSwitcher =
  !shouldHideModeSwitcher && availableModes.length > 1 ? (
   <Select
    value={activeMode}
    onValueChange={(val) => {
     if (
      val === "vocab" ||
      val === "dictation" ||
      val === "sentence-dictation" ||
      val === "grammar" ||
      val === "practice"
     ) {
      setUserSelectedMode(val);
     }
    }}
   >
    <SelectTrigger
     size="compact"
     aria-label="Chọn phần học"
     className="max-w-[148px] min-w-0 shrink-0"
    >
     <SelectValue placeholder={activeModeLabel}>{activeModeLabel}</SelectValue>
    </SelectTrigger>
    <SelectContent align="end" container={portalContainer}>
     <SelectGroup>
      {availableModes.map(({ mode, label, count }) => (
       <SelectItem key={mode} value={mode}>
        {`${label} (${count})`}
       </SelectItem>
      ))}
     </SelectGroup>
    </SelectContent>
   </Select>
  ) : null;

 if (activeMode === "dictation" && vocabItems.length > 0) {
  return (
   <AmbientPipDictationCard
    key="word-dictation"
    items={vocabItems}
    lessonTitle={lessonTitle}
    onClose={onClose}
    isFloatingInApp={isFloatingInApp}
    isInline={isInline}
    extraHeaderActions={modeSwitcher}
   />
  );
 }

 if (activeMode === "sentence-dictation" && sentenceDictationItems.length > 0) {
  return (
   <AmbientPipDictationCard
    key={`sentence-dictation:${initialSentenceSectionId ?? "all"}`}
    items={sentenceDictationItems}
    lessonTitle={lessonTitle}
    initialMode="zh-to-zh"
    isSentenceDictation
    initialSectionId={initialSentenceSectionId}
    onClose={onClose}
    isFloatingInApp={isFloatingInApp}
    isInline={isInline}
    extraHeaderActions={modeSwitcher}
   />
  );
 }

 if (activeMode === "grammar" && grammarItems.length > 0) {
  return (
   <AmbientPipGrammarCard
    items={grammarItems}
    lessonTitle={lessonTitle}
    onClose={onClose}
    isFloatingInApp={isFloatingInApp}
    isInline={isInline}
    extraHeaderActions={modeSwitcher}
   />
  );
 }

 if (activeMode === "practice" && practiceItems.length > 0) {
  return (
   <AmbientPipExerciseRunner
    key={`practice:${initialPracticeScope ?? "all"}`}
    items={practiceItems}
    lessonTitle={lessonTitle}
    initialPracticeScope={initialPracticeScope}
    onClose={onClose}
    isFloatingInApp={isFloatingInApp}
    isInline={isInline}
    extraHeaderActions={modeSwitcher}
   />
  );
 }

 return (
  <AmbientPipFlashcard
   items={vocabItems}
   lessonTitle={lessonTitle}
   onClose={onClose}
   isFloatingInApp={isFloatingInApp}
   isInline={isInline}
   extraHeaderActions={modeSwitcher}
  />
 );
}
