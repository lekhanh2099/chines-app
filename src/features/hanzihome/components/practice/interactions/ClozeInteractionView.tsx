"use client";

import { useEffect, useMemo, useRef } from "react";
import { AnswerInput } from "@/components/ui/forms/answer-input";
import { Badge } from "@/components/ui/display/badge";
import {
 HanziText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 buildDictationDiff,
 type DictationDiffToken,
} from "@/features/hanzihome/practice/dictation-comparison";
import { cn } from "@/lib/utils";
import type { InteractionComponentProps } from "../universal-exercise.types";

const QUESTION_NUMBER = /^(?:[（(]\d+[)）]|\d+[.、)）]|[①-⑳])\s*/u;

function ClozeCharDiff({ diff }: { diff: readonly DictationDiffToken[] }) {
 return (
  <div className="flex flex-wrap items-center gap-1">
   {diff.map((token, idx) => {
    const isMatch = token.kind === "match";
    const typed = token.kind === "missing" ? "＿" : token.value;
    const correct = token.kind === "extra" ? "" : (token.expected ?? "");
    return (
     <span
      key={`${idx}-${token.kind}-${token.value}`}
      className="inline-grid justify-items-center leading-none"
      title={isMatch ? undefined : correct ? `Đúng là ${correct}` : "Thừa chữ này"}
     >
      <span
       className={cn(
        "font-hanzi text-xl font-black",
        isMatch ? "text-success-text" : "text-danger-text",
        token.kind === "extra" && "line-through opacity-75",
       )}
      >
       {typed}
      </span>
      <span
       className={cn("font-hanzi text-xs font-bold text-success-text", isMatch && "invisible")}
       aria-hidden={isMatch}
      >
       {correct || "\u00a0"}
      </span>
     </span>
    );
   })}
  </div>
 );
}

export function ClozeInteractionView({
 item,
 value,
 isSubmitted,
 isCorrect,
 onChange,
 onSubmit,
 onNext,
 onRetry,
}: InteractionComponentProps) {
 const inputRef = useRef<HTMLInputElement>(null);

 useEffect(() => {
  inputRef.current?.focus({ preventScroll: true });
 }, [item.id, isSubmitted]);

 const expectedAnswer = item.interaction.type === "cloze" ? item.interaction.expectedAnswer : "";
 const primaryExpected = useMemo(() => {
  const first = expectedAnswer
   .split(/[/\n]/u)
   .map((part) => part.trim().replace(QUESTION_NUMBER, ""))
   .find(Boolean);
  return first ?? expectedAnswer.trim();
 }, [expectedAnswer]);

 const wrongDiff = useMemo(() => {
  if (!isSubmitted || isCorrect !== false || !primaryExpected) return [];
  return buildDictationDiff(primaryExpected, value);
 }, [isCorrect, isSubmitted, primaryExpected, value]);

 if (item.interaction.type !== "cloze") {
  return null;
 }

 const { placeholder, preText, postText } = item.interaction;
 const hasMultipleCandidates = expectedAnswer.includes("/") || expectedAnswer.includes("\n");

 return (
  <div className="grid gap-2.5">
   <div className="flex flex-wrap items-center gap-2 text-base sm:text-lg">
    {preText ? (
     <HanziText as="span" size="inherit" weight="semibold" leading="relaxed">
      {preText}
     </HanziText>
    ) : null}

    <div className="min-w-28 max-w-xs flex-1">
     <AnswerInput
      ref={inputRef}
      density="compact"
      surface="card"
      value={value}
      enterKeyHint={isSubmitted ? "next" : "done"}
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      validation={isSubmitted ? (isCorrect ? "success" : "danger") : "none"}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
       if (e.nativeEvent.isComposing) return;
       if (e.key === "Enter") {
        if (isSubmitted) {
         e.preventDefault();
         onNext?.();
        } else if (value.trim()) {
         e.preventDefault();
         onSubmit();
        }
       } else if (e.key === "Escape" && isSubmitted) {
        e.preventDefault();
        onRetry?.();
       }
      }}
      placeholder={placeholder ?? "Nhập từ..."}
      aria-label="Đáp án điền từ"
     />
    </div>

    {postText ? (
     <HanziText as="span" size="inherit" weight="semibold" leading="relaxed">
      {postText}
     </HanziText>
    ) : null}
   </div>

   {isSubmitted ? (
    isCorrect ? (
     <div className="flex flex-wrap items-center gap-2 pt-0.5">
      <Badge variant="success" size="md" casing="natural">
       Chính xác!
      </Badge>
     </div>
    ) : (
     <div className="grid gap-2 rounded-xl border border-danger/30 bg-bg-subtle p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
       <Badge variant="danger" size="sm" casing="natural">
        Chưa chính xác
       </Badge>
       <StudyInstructionText variant="caption" tone="muted">
        Gõ để sửa · Esc sửa lại · Enter sang tiếp
       </StudyInstructionText>
      </div>
      {wrongDiff.length > 0 ? <ClozeCharDiff diff={wrongDiff} /> : null}
      <div className="flex flex-wrap items-baseline gap-1.5 text-sm">
       <StudyInstructionText tone="secondary" variant="caption" weight="semibold">
        Đáp án đúng:
       </StudyInstructionText>
       <HanziText as="span" size="inherit" weight="black" tone="accent">
        {hasMultipleCandidates ? expectedAnswer : primaryExpected}
       </HanziText>
      </div>
     </div>
    )
   ) : null}
  </div>
 );
}
