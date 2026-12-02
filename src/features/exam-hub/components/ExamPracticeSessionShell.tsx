"use client";

import { useEffect, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, Shuffle, Trophy, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Label } from "@/components/ui/forms/label";
import { Switch } from "@/components/ui/forms/switch";
import { Card } from "@/components/ui/layout/card";

export function ExamPracticeSessionShell({
 currentIndex,
 total,
 answeredCount,
 correctCount,
 retryCount,
 isCompleted,
 canAdvance,
 primaryActionLabel,
 smartHint,
 showExplanations,
 onShowExplanationsChange,
 onPrev,
 onNext,
 onShuffle,
 onRestart,
 onRetryNeedsReview,
 onExit,
 children,
}: {
 currentIndex: number;
 total: number;
 answeredCount: number;
 correctCount: number;
 retryCount: number;
 isCompleted: boolean;
 canAdvance: boolean;
 primaryActionLabel?: string;
 smartHint?: string;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
 onPrev: () => void;
 onNext: () => void;
 onShuffle: () => void;
 onRestart: () => void;
 onRetryNeedsReview: () => void;
 onExit: () => void;
 children: ReactNode;
}) {
 const t = useTranslations("ExamHub");
 const isLastItem = currentIndex + 1 >= total;
 const progressPercent = total > 0 ? Math.round(((currentIndex + 1) / total) * 100) : 0;

 useEffect(() => {
  const handleKeyDown = (event: KeyboardEvent) => {
   if (event.key === "Escape") {
    event.preventDefault();
    onExit();
    return;
   }
   const target = event.target;
   const isEditable =
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
   if (isEditable) {
    return;
   }
   if (event.key === "ArrowLeft") {
    event.preventDefault();
    onPrev();
   } else if (event.key === "ArrowRight") {
    event.preventDefault();
    onNext();
   } else if (event.key === "Enter" && canAdvance && !isCompleted) {
    event.preventDefault();
    onNext();
   }
  };

  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
 }, [canAdvance, isCompleted, onExit, onNext, onPrev]);

 if (isCompleted) {
  return (
   <Card variant="default" padding="lg" className="grid min-w-0 justify-items-center gap-4">
    <div className="flex items-center gap-2 text-success-text">
     <Trophy className="size-6 shrink-0" aria-hidden="true" />
     <Typography as="h2" variant="sectionTitle" tone="default">
      {t("session.completedTitle")}
     </Typography>
    </div>

    <Typography as="p" variant="body" tone="secondary" align="center">
     {t("session.completedSummary", {
      answered: answeredCount,
      total,
      correct: correctCount,
     })}
    </Typography>

    <div className="flex flex-wrap items-center justify-center gap-2">
     {retryCount > 0 ? (
      <Button type="button" variant="default" size="compact" onClick={onRetryNeedsReview}>
       <RotateCcw aria-hidden="true" />
       <span>{t("session.retryWrong", { count: retryCount })}</span>
      </Button>
     ) : null}
     <Button type="button" variant="outline" size="compact" onClick={onRestart}>
      <RotateCcw aria-hidden="true" />
      <span>{t("session.restart")}</span>
     </Button>
     <Button type="button" variant="ghost" size="compact" onClick={onExit}>
      <span>{t("session.backToList")}</span>
     </Button>
    </div>
   </Card>
  );
 }

 return (
  <div className="grid min-w-0 gap-3.5">
   <Card variant="subtle" padding="sm" className="grid min-w-0 gap-2.5">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
     <div className="flex min-w-0 flex-wrap items-center gap-3">
      <Typography as="span" variant="label" tone="default">
       {t("session.progressLabel", { current: currentIndex + 1, total })}
      </Typography>
      {answeredCount > 0 ? (
       <div className="flex items-center gap-1.5 text-success-text">
        <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
        <Typography as="span" variant="caption" tone="inherit">
         {t("session.liveStats", { answered: answeredCount, correct: correctCount })}
        </Typography>
       </div>
      ) : null}
     </div>

     <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1.5">
       <Switch
        id="exam-session-explanations-switch"
        size="sm"
        tone="accent"
        checked={showExplanations}
        onCheckedChange={onShowExplanationsChange}
       />
       <Label htmlFor="exam-session-explanations-switch" variant="caption" tone="secondary">
        {t("modes.showExplanations")}
       </Label>
      </div>
      <Button type="button" variant="ghost" size="compact" onClick={onShuffle}>
       <Shuffle aria-hidden="true" />
       <span>{t("session.shuffle")}</span>
      </Button>
      <Button type="button" variant="ghost" size="compact" onClick={onExit}>
       <X aria-hidden="true" />
       <span>{t("session.exit")}</span>
      </Button>
     </div>
    </div>

    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle">
     <div
      className="h-full rounded-full bg-primary transition-all"
      style={{ width: `${progressPercent}%` }}
     />
    </div>
   </Card>

   {children}

   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <Button
     type="button"
     variant="ghost"
     size="compact"
     disabled={currentIndex === 0}
     onClick={onPrev}
    >
     <ArrowLeft aria-hidden="true" />
     <span>{t("session.previous")}</span>
    </Button>

    {smartHint ? (
     <Typography as="span" variant="caption" tone="muted">
      {smartHint}
     </Typography>
    ) : null}

    <Button
     type="button"
     variant={canAdvance ? "default" : "outline"}
     size="compact"
     onClick={onNext}
    >
     <span>{primaryActionLabel ?? (isLastItem ? t("session.finish") : t("session.next"))}</span>
     <ArrowRight aria-hidden="true" />
    </Button>
   </div>
  </div>
 );
}
