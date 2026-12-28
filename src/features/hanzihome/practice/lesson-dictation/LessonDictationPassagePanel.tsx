"use client";

import { useRef, type KeyboardEventHandler } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Textarea } from "@/components/ui/forms/textarea";
import { Card } from "@/components/ui/layout/card";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 createListeningHotkeyHandlers,
 resolveListeningShortcut,
 runListeningShortcutAction,
} from "@/features/hanzihome/listening/useListeningHotkeys";
import { PreviousAnswersSwitch } from "@/features/hanzihome/practice/saved-answers/PreviousAnswersSwitch";
import { PreviousResultBadge } from "@/features/hanzihome/practice/saved-answers/PreviousResultBadge";
import { SavedAnswersNotice } from "@/features/hanzihome/practice/saved-answers/SavedAnswersNotice";
import type { DictationAnswers } from "@/features/hanzihome/practice/saved-answers/useDictationAnswers";
import { normalizeChineseAnswer } from "@/features/hanzihome/practice/text-comparison";

import {
 passageScore,
 type LessonDictationEntry,
 type PassageSentenceResult,
} from "./lesson-dictation-model";
import type { LessonDictationHotkeys } from "./LessonDictationSentenceEditor";
import type { DictationWorkItem } from "./useDictationWork";

const WEAK_SCORE = 80;

/** Whole-passage dictation: one answer box, then a result for each sentence. */
export function LessonDictationPassagePanel({
 entries,
 item: { answer, isChecked, previous },
 results,
 savedAnswers,
 hotkeys,
 onAnswerChange,
 onCheck,
 onEdit,
 onPracticeSentence,
}: {
 entries: readonly LessonDictationEntry[];
 item: DictationWorkItem;
 results: readonly PassageSentenceResult[];
 savedAnswers?: Pick<DictationAnswers, "status" | "waitingCount">;
 hotkeys: LessonDictationHotkeys;
 onAnswerChange: (value: string) => void;
 onCheck: () => void;
 onEdit: () => void;
 onPracticeSentence: (index: number) => void;
}) {
 const t = useTranslations("Dictation.lesson");
 const controlTapRef = useRef({ downTime: -1, comboUsed: false });
 const typedCount = Array.from(normalizeChineseAnswer(answer)).length;
 const score = passageScore(entries, results);
 const weakIndexes = results.flatMap((result, index) => (result.score < WEAK_SCORE ? [index] : []));

 const onKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (event) => {
  if (event.key === "Control") {
   controlTapRef.current = { downTime: event.timeStamp, comboUsed: false };
  } else if (controlTapRef.current.downTime >= 0) {
   controlTapRef.current.comboUsed = true;
  }
  if (event.nativeEvent.isComposing) return;
  const action = resolveListeningShortcut(event.nativeEvent, true);
  if (action === null) return;
  if (!runListeningShortcutAction(action, createListeningHotkeyHandlers(hotkeys))) return;
  event.preventDefault();
  event.stopPropagation();
 };

 const onKeyUp: KeyboardEventHandler<HTMLTextAreaElement> = (event) => {
  if (event.key !== "Control") return;
  const { downTime, comboUsed } = controlTapRef.current;
  controlTapRef.current = { downTime: -1, comboUsed: false };
  if (downTime >= 0 && !comboUsed && event.timeStamp - downTime < 600) hotkeys.onPlayToggle();
 };

 return (
  <Card variant="section" padding="md" className="grid min-w-0 content-start gap-3">
   <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
     <Typography as="label" htmlFor="dictation-passage-answer" variant="cardTitle">
      {t("passageTitle")}
     </Typography>
     {!isChecked && previous ? (
      <PreviousResultBadge score={previous.score} answeredAt={previous.created_at} usesPercent />
     ) : null}
    </div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
     {savedAnswers ? (
      <div className="in-data-[room=open]:hidden">
       <PreviousAnswersSwitch />
      </div>
     ) : null}
     <Typography variant="caption" tone="muted">
      {t("passageMeta", { count: typedCount })}
     </Typography>
    </div>
    {savedAnswers ? (
     <SavedAnswersNotice {...savedAnswers} className="basis-full in-data-[room=open]:hidden" />
    ) : null}
   </div>
   <Textarea
    font="hanzi"
    id="dictation-passage-answer"
    value={answer}
    rows={9}
    density="comfortable"
    surface="field"
    lang="zh-CN"
    readOnly={isChecked}
    aria-label={t("passageAria")}
    aria-keyshortcuts="Control Control+Enter Meta+Enter Alt+KeyR Alt+ArrowLeft Alt+ArrowRight"
    autoCapitalize="off"
    autoCorrect="off"
    spellCheck={false}
    placeholder={t("passagePlaceholder")}
    onKeyDown={onKeyDown}
    onKeyUp={onKeyUp}
    onChange={(event) => onAnswerChange(event.target.value)}
   />
   <div className="flex flex-wrap items-center justify-end gap-2">
    {isChecked ? (
     <Button type="button" size="touch" variant="outline" onClick={onEdit}>
      {t("editPassage")}
     </Button>
    ) : (
     <Button
      type="button"
      size="touch"
      variant="default"
      disabled={!answer.trim()}
      onClick={onCheck}
     >
      {t("checkPassage")}
     </Button>
    )}
   </div>

   {isChecked ? (
    <div className="grid min-w-0 gap-2 border-t border-border-default pt-3">
     <div className="flex flex-wrap items-baseline justify-between gap-2">
      <Typography as="h3" variant="cardTitle">
       {t("passageResultTitle")}
      </Typography>
      <Typography
       variant="label"
       tone={score === 100 ? "success" : "warning"}
       className="tabular-nums"
      >
       {t("passageScore", { score })}
      </Typography>
     </div>
     <Typography variant="caption" tone="muted">
      {t("passageResultHelp")}
     </Typography>
     <div className="grid min-w-0 gap-1.5">
      {results.map((result, index) => (
       <Button
        key={result.entryId}
        type="button"
        size="touch"
        variant="surfaceCard"
        align="start"
        className="w-full min-w-0 gap-3"
        onClick={() => onPracticeSentence(index)}
       >
        <Typography as="span" variant="caption" tone="muted" className="shrink-0">
         {t("sentenceLabel", { number: index + 1 })}
        </Typography>
        <span className="min-w-0 flex-1 truncate text-left">
         <HanziText size="small">{entries[index]?.zh ?? ""}</HanziText>
        </span>
        <Typography
         as="span"
         variant="label"
         tone={result.score === 100 ? "success" : result.score >= WEAK_SCORE ? "warning" : "danger"}
         className="shrink-0 tabular-nums"
        >
         {`${result.score}%`}
        </Typography>
       </Button>
      ))}
     </div>
     {weakIndexes.length > 0 ? (
      <Button
       type="button"
       size="touch"
       variant="warning"
       onClick={() => onPracticeSentence(weakIndexes[0] ?? 0)}
      >
       {t("practiceWeak", { count: weakIndexes.length })}
      </Button>
     ) : null}
    </div>
   ) : null}
  </Card>
 );
}
