"use client";

import { useEffect, useRef, useState } from "react";
import { PenTool, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/actions/button";
import {
 playCharacterCompleteSound,
 playStrokeMistakeSound,
 playStrokeSuccessSound,
 triggerHaptic,
} from "@/lib/audio/sound-effects";

type HanziWriterModule = (typeof import("hanzi-writer"))["default"];
type HanziWriterInstance = ReturnType<HanziWriterModule["create"]>;

const writerContainerClassName =
 "relative flex aspect-square h-auto w-full max-w-40 items-center justify-center rounded-xl border border-border-default bg-bg-card text-8xl font-bold text-text-primary";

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

type CharacterWriterCardProps = {
 character: string;
};

function CharacterWriterCard({ character }: CharacterWriterCardProps) {
 const t = useTranslations("Inspector.writer");
 const containerRef = useRef<HTMLDivElement>(null);
 const writerRef = useRef<{ value?: HanziWriterInstance }>({});
 const [quizMode, setQuizMode] = useState(false);

 useEffect(() => {
  if (!containerRef.current || typeof window === "undefined") return;

  const container = containerRef.current;
  const writerState = writerRef.current;
  let isActive = true;

  writerState.value?.cancelQuiz?.();
  delete writerState.value;
  setQuizMode(false);
  container.className = writerContainerClassName;
  container.innerHTML = "";

  const drawGrid = () => {
   if (container.querySelector(".hanzi-grid-bg")) return;

   const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
   svg.setAttribute("class", "hanzi-grid-bg");
   svg.setAttribute("width", "160");
   svg.setAttribute("height", "160");
   svg.style.position = "absolute";
   svg.style.top = "0";
   svg.style.left = "0";
   svg.style.zIndex = "0";
   svg.style.pointerEvents = "none";
   svg.style.opacity = "0.15";
   svg.style.color = getThemeColor("--border");
   svg.innerHTML = `
    <rect width="160" height="160" fill="none" stroke="currentColor" stroke-width="1.5"/>
    <line x1="80" y1="0" x2="80" y2="160" stroke="currentColor" stroke-width="0.8" stroke-dasharray="4,3"/>
    <line x1="0" y1="80" x2="160" y2="80" stroke="currentColor" stroke-width="0.8" stroke-dasharray="4,3"/>
    <line x1="0" y1="0" x2="160" y2="160" stroke="currentColor" stroke-width="0.5" stroke-dasharray="4,3"/>
    <line x1="160" y1="0" x2="0" y2="160" stroke="currentColor" stroke-width="0.5" stroke-dasharray="4,3"/>
   `;
   container.insertBefore(svg, container.firstChild);
  };

  const renderStaticCharacter = () => {
   container.className = writerContainerClassName;
   container.innerHTML = "";
   container.textContent = character;
  };

  void import("hanzi-writer")
   .then(async (HanziWriterModule) => {
    if (!isActive) return;

    const HanziWriter = HanziWriterModule.default;
    const strokeColor = getThemeColor("--foreground");
    const radicalColor = getThemeColor("--primary");
    const outlineColor = getThemeColor("--border");
    const drawingColor = getThemeColor("--destructive");

    try {
     const charData = await HanziWriter.loadCharacterData(character);
     if (!isActive) return;

     drawGrid();
     const writer = HanziWriter.create(container, character, {
      width: 160,
      height: 160,
      padding: 10,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 200,
      strokeColor,
      radicalColor,
      outlineColor,
      drawingColor,
      showOutline: true,
      showCharacter: true,
      charDataLoader: () => charData,
     });

     writerState.value = writer;
     requestAnimationFrame(() => {
      if (!isActive) return;
      void writer.hideCharacter?.({ duration: 0 })?.then(() => writer.animateCharacter?.());
     });
    } catch {
     renderStaticCharacter();
    }
   })
   .catch(() => {
    if (isActive) renderStaticCharacter();
   });

  return () => {
   isActive = false;
   writerState.value?.cancelQuiz?.();
   delete writerState.value;
   container.innerHTML = "";
  };
 }, [character]);

 const handlePlayAnimation = () => {
  void writerRef.current.value?.animateCharacter?.();
 };

 const handleQuizMode = () => {
  if (!writerRef.current.value?.quiz) return;

  setQuizMode(true);
  void writerRef.current.value.quiz({
   onCorrectStroke: () => {
    playStrokeSuccessSound();
    triggerHaptic("stroke");
   },
   onMistake: () => {
    playStrokeMistakeSound();
    triggerHaptic("mistake");
   },
   onComplete: () => {
    playCharacterCompleteSound();
    triggerHaptic("success");
    toast.success(t("correct"));
    setQuizMode(false);
   },
  });
 };

 return (
  <div className="flex w-full max-w-full min-w-0 flex-col items-center gap-3 overflow-hidden">
   <div ref={containerRef} className={writerContainerClassName} />

   <div className="flex flex-wrap items-center justify-center gap-2">
    <Button variant="outline" size="sm" className="min-w-0" onClick={handlePlayAnimation}>
     <Play className="h-3.5 w-3.5" />
     {t("strokes")}
    </Button>
    <Button
     variant="ghost"
     size="sm"
     className="min-w-0"
     onClick={handleQuizMode}
     disabled={quizMode}
    >
     <PenTool className="h-3.5 w-3.5" />
     {t("practice")}
    </Button>
   </div>
  </div>
 );
}

export { CharacterWriterCard };
