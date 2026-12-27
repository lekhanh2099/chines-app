"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { PenTool, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 playCharacterCompleteSound,
 playStrokeMistakeSound,
 playStrokeSuccessSound,
 triggerHaptic,
} from "@/lib/audio/sound-effects";

type HanziWriterModule = (typeof import("hanzi-writer"))["default"];
type HanziWriterInstance = ReturnType<HanziWriterModule["create"]>;

const strokePauseMs = 200;

/**
 * A theme token as `rgba()`. hanzi-writer only reads hex and `rgb()/rgba()`, and throws on the
 * `oklch()`/`lab()` values of the theme, so one canvas pixel does the conversion.
 */
function getThemeColor(name: string) {
 const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
 const canvas = document.createElement("canvas");
 canvas.width = 1;
 canvas.height = 1;
 const context = canvas.getContext("2d", { willReadFrequently: true });
 if (!context) return "rgb(128, 128, 128)";
 context.fillStyle = value;
 context.fillRect(0, 0, 1, 1);
 const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
 return `rgba(${red}, ${green}, ${blue}, ${(alpha / 255).toFixed(3)})`;
}

/** The writing on show belongs to `character`; one of another character counts as not started. */
type Writing = {
 character: string;
 stroke: number;
 total: number;
 isQuiz: boolean;
 isUnavailable: boolean;
};

const notStarted: Writing = {
 character: "",
 stroke: 0,
 total: 0,
 isQuiz: false,
 isUnavailable: false,
};

/** Draws `character` stroke by stroke in `targetRef`, or lets the learner write it there. */
function useCharacterWriter(character: string) {
 const t = useTranslations("Inspector.writer");
 const targetRef = useRef<HTMLDivElement>(null);
 const writerRef = useRef<{ value?: HanziWriterInstance; total: number; run: number }>({
  total: 0,
  run: 0,
 });
 const [writing, setWriting] = useState(notStarted);
 const current = writing.character === character ? writing : notStarted;

 /** Each start ends the one before it: `run` tells a stopped animation that it is over. */
 const animate = async () => {
  const { value: writer, total } = writerRef.current;
  if (!writer) return;
  writerRef.current.run += 1;
  const { run } = writerRef.current;
  const isCurrent = () => writerRef.current.run === run;
  const show = (stroke: number) =>
   setWriting({ character, stroke, total, isQuiz: false, isUnavailable: false });

  writer.cancelQuiz();
  show(0);
  await writer.hideCharacter({ duration: 0 });
  for (let stroke = 0; stroke < total; stroke += 1) {
   if (!isCurrent()) return;
   show(stroke + 1);
   await writer.animateStroke(stroke);
   await new Promise((resolve) => setTimeout(resolve, strokePauseMs));
  }
 };

 const practise = () => {
  const { value: writer, total } = writerRef.current;
  if (!writer) return;
  writerRef.current.run += 1;
  const show = (stroke: number, isQuiz: boolean) =>
   setWriting({ character, stroke, total, isQuiz, isUnavailable: false });

  show(0, true);
  void writer.quiz({
   onCorrectStroke: ({ strokeNum }) => {
    show(strokeNum + 1, true);
    playStrokeSuccessSound();
    triggerHaptic("stroke");
   },
   onMistake: () => {
    playStrokeMistakeSound();
    triggerHaptic("mistake");
   },
   onComplete: () => {
    show(total, false);
    playCharacterCompleteSound();
    triggerHaptic("success");
    toast.success(t("correct"));
   },
  });
 };

 const animateFirst = useEffectEvent(() => void animate());

 useEffect(() => {
  const target = targetRef.current;
  const state = writerRef.current;
  if (!target) return;
  let isActive = true;

  const load = async () => {
   const { default: HanziWriter } = await import("hanzi-writer");
   const data = await HanziWriter.loadCharacterData(character);
   if (!isActive || !data) return;
   const size = target.clientWidth;
   state.total = data.strokes.length;
   state.value = HanziWriter.create(target, character, {
    width: size,
    height: size,
    padding: size / 16,
    strokeAnimationSpeed: 1,
    strokeColor: getThemeColor("--foreground"),
    radicalColor: getThemeColor("--primary"),
    outlineColor: getThemeColor("--border"),
    drawingColor: getThemeColor("--destructive"),
    showOutline: true,
    showCharacter: false,
    charDataLoader: () => data,
   });
   animateFirst();
  };
  load().catch(() => {
   if (isActive) setWriting({ ...notStarted, character, isUnavailable: true });
  });

  return () => {
   isActive = false;
   state.run += 1;
   state.value?.cancelQuiz();
   delete state.value;
   target.replaceChildren();
  };
 }, [character]);

 return { targetRef, writing: current, animate, practise };
}

/** One character to watch or to write, beside its title, progress and `picker`. */
export function CharacterWriterCard({
 character,
 title,
 picker,
}: {
 character: string;
 title: string;
 /** Chooses another character of the same word. */
 picker?: ReactNode;
}) {
 const t = useTranslations("Inspector.writer");
 const { targetRef, writing, animate, practise } = useCharacterWriter(character);
 const isReady = writing.total > 0;

 return (
  <div className="grid min-w-0 gap-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center">
   <div className="relative mx-auto aspect-square w-full max-w-72 overflow-hidden rounded-xl border border-border-default bg-bg-card">
    <WritingGrid />
    <div ref={targetRef} className="absolute inset-0 touch-none" />
    {writing.isUnavailable ? (
     <span
      lang="zh-CN"
      className="absolute inset-0 grid place-items-center text-8xl font-bold text-text-primary"
     >
      {character}
     </span>
    ) : null}
   </div>
   <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
     <Typography as="h3" variant="sectionTitle">
      {title}
     </Typography>
     {isReady ? (
      <Typography as="span" variant="bodySmall" tone="muted" className="tabular-nums">
       {t("progress", { stroke: writing.stroke, total: writing.total })}
      </Typography>
     ) : null}
    </div>
    {picker}
    <div className="grid gap-2 sm:flex sm:flex-wrap">
     <Button
      type="button"
      variant="outline"
      size="touch"
      disabled={!isReady}
      onClick={() => void animate()}
     >
      <Play data-icon="inline-start" />
      {t("strokes")}
     </Button>
     <Button
      type="button"
      variant="outline"
      size="touch"
      disabled={!isReady || writing.isQuiz}
      onClick={practise}
     >
      <PenTool data-icon="inline-start" />
      {t("practice")}
     </Button>
    </div>
   </div>
  </div>
 );
}

function WritingGrid() {
 return (
  <svg
   aria-hidden="true"
   viewBox="0 0 160 160"
   className="absolute inset-0 size-full text-text-muted opacity-25"
   stroke="currentColor"
   strokeWidth="0.6"
   strokeDasharray="4 3"
  >
   <path d="M80 0V160M0 80H160M0 0L160 160M160 0L0 160" />
  </svg>
 );
}
