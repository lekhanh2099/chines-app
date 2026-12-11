"use client";

import { useEffect, useRef, type KeyboardEventHandler } from "react";
import { ArrowRight, Lightbulb, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Textarea } from "@/components/ui/forms/textarea";
import {
 PinyinText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { DictationAttempt } from "@/features/dictation/dictation-session";
import {
 createListeningHotkeyHandlers,
 resolveListeningShortcut,
 runListeningShortcutAction,
} from "@/features/hanzihome/listening/useListeningHotkeys";
import { normalizeChineseAnswer } from "@/features/hanzihome/practice/text-comparison";

import { LessonDictationDiffResult } from "./LessonDictationDiffResult";
import { annotateDictationDiff, type LessonDictationEntry } from "./lesson-dictation-model";

export type LessonDictationHotkeys = Parameters<typeof createListeningHotkeyHandlers>[0];

/**
 * Answer box of one sentence. Enter checks the answer and, once checked, moves
 * to the next sentence; Shift+Enter breaks the line and an IME composition
 * keeps Enter for itself.
 */
export function LessonDictationSentenceEditor({
 entry,
 index,
 answer,
 attempt,
 attemptCount,
 isChecked,
 hintVisible,
 hotkeys,
 hasNext,
 editCaret,
 onAnswerChange,
 onCheck,
 onEditAgain,
 onNext,
 onReplay,
 onToggleHint,
}: {
 entry: LessonDictationEntry;
 index: number;
 answer: string;
 attempt?: DictationAttempt;
 attemptCount: number;
 isChecked: boolean;
 hintVisible: boolean;
 hotkeys: LessonDictationHotkeys;
 hasNext: boolean;
 /** Caret to place in the answer when editing reopens after a check. */
 editCaret: number | null;
 onAnswerChange: (value: string) => void;
 onCheck: () => void;
 onEditAgain: () => void;
 onNext: () => void;
 onReplay: () => void;
 onToggleHint: () => void;
}) {
 const t = useTranslations("Dictation.lesson");
 const textareaRef = useRef<HTMLTextAreaElement>(null);
 const afterCheckRef = useRef<HTMLButtonElement>(null);
 const controlTapRef = useRef({ downTime: -1, comboUsed: false });
 const characterCount = Array.from(normalizeChineseAnswer(entry.zh)).length;

 const perfect = attempt?.score === 100;

 useEffect(() => {
  // After a check Enter acts on the focused button: a perfect sentence moves on,
  // a sentence with mistakes reopens with the caret on the first one.
  if (isChecked) {
   afterCheckRef.current?.focus({ preventScroll: true });
   return;
  }
  const textarea = textareaRef.current;
  if (!textarea) return;
  textarea.focus({ preventScroll: true });
  if (editCaret !== null) textarea.setSelectionRange(editCaret, editCaret);
 }, [entry.id, isChecked, editCaret]);

 const onKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (event) => {
  if (event.key === "Control") {
   controlTapRef.current = { downTime: event.timeStamp, comboUsed: false };
  } else if (controlTapRef.current.downTime >= 0) {
   controlTapRef.current.comboUsed = true;
  }
  if (event.nativeEvent.isComposing) return;
  if (
   event.key === "Enter" &&
   !event.shiftKey &&
   !event.ctrlKey &&
   !event.metaKey &&
   !event.altKey
  ) {
   event.preventDefault();
   if (answer.trim()) onCheck();
   return;
  }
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

 const tokens = isChecked && attempt ? annotateDictationDiff(entry.zh, attempt.answer) : [];

 return (
  <div className="grid min-w-0 gap-3">
   <div className="flex flex-wrap items-baseline justify-between gap-2 in-data-[room=open]:hidden">
    <Typography as="label" htmlFor={`dictation-answer-${entry.id}`} variant="cardTitle">
     {t("answerPrompt")}
    </Typography>
    <Typography variant="caption" tone="muted">
     {attemptCount > 0
      ? t("attemptMeta", { count: characterCount, attempt: attemptCount + (isChecked ? 0 : 1) })
      : t("answerMeta", { count: characterCount })}
    </Typography>
   </div>

   {hintVisible && entry.pinyin ? (
    <PinyinText as="p" variant="bodySmall" tone="accent" wrapping="preWrap">
     {entry.pinyin}
    </PinyinText>
   ) : null}

   {isChecked && attempt ? (
    <div className="grid gap-2">
     <LessonDictationDiffResult tokens={tokens} score={attempt.score} keyPrefix={entry.id} />
     {entry.vi ? (
      <TranslationText variant="bodySmall" tone="muted" wrapping="preWrap">
       {`${t("meaning")}: ${entry.vi}`}
      </TranslationText>
     ) : null}
    </div>
   ) : (
    <Textarea
     ref={textareaRef}
     font="hanzi"
     id={`dictation-answer-${entry.id}`}
     value={answer}
     rows={3}
     density="comfortable"
     surface="field"
     lang="zh-CN"
     aria-label={t("answerAria", { number: index + 1 })}
     aria-keyshortcuts="Enter Control Alt+KeyR Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown Control+ArrowLeft Control+ArrowRight"
     autoCapitalize="off"
     autoCorrect="off"
     spellCheck={false}
     placeholder={t("answerPlaceholder")}
     onKeyDown={onKeyDown}
     onKeyUp={onKeyUp}
     onChange={(event) => onAnswerChange(event.target.value)}
    />
   )}

   <div className="flex min-w-0 items-center gap-2 in-data-[room=open]:hidden">
    <Button
     type="button"
     size="touch"
     variant={hintVisible ? "active" : "outline"}
     aria-pressed={hintVisible}
     title={hintVisible ? t("hideHint") : t("showHint")}
     onClick={onToggleHint}
    >
     <Lightbulb data-icon="inline-start" aria-hidden="true" />
     <span className="max-sm:sr-only">{hintVisible ? t("hideHint") : t("showHint")}</span>
    </Button>
    <Button type="button" size="touch" variant="outline" title={t("replay")} onClick={onReplay}>
     <RotateCcw data-icon="inline-start" aria-hidden="true" />
     <span className="max-sm:sr-only">{t("replay")}</span>
    </Button>
    <div className="flex min-w-0 flex-1 justify-end gap-2">
     {isChecked ? (
      <>
       <Button
        ref={perfect && hasNext ? undefined : afterCheckRef}
        type="button"
        size="touch"
        variant="outline"
        className="max-sm:flex-1"
        onClick={onEditAgain}
       >
        {t("editAgain")}
       </Button>
       {hasNext ? (
        <Button
         ref={perfect ? afterCheckRef : undefined}
         type="button"
         size="touch"
         variant={perfect ? "default" : "outline"}
         className="max-sm:flex-1"
         onClick={onNext}
        >
         {t("nextSentence")}
         <ArrowRight data-icon="inline-end" aria-hidden="true" />
        </Button>
       ) : null}
      </>
     ) : (
      <Button
       type="button"
       size="touch"
       variant="default"
       className="max-sm:flex-1"
       disabled={!answer.trim()}
       onClick={onCheck}
      >
       {t("check")}
      </Button>
     )}
    </div>
   </div>
  </div>
 );
}
