"use client";

import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { AnswerInput } from "@/components/ui/forms/answer-input";
import { TranslationText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { splitTrailingTranslation } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { cn } from "@/lib/utils";
import { BusinessChineseText } from "./BusinessChineseText";
import type {
 ParsedPracticeExerciseItem,
 PracticeAnswerEvaluation,
} from "./business-chinese-study-utils";

/** Options up to this many characters share a row; longer ones need the full width. */
const SHORT_OPTION_CHARACTERS = 8;

type ExerciseChoicesProps = {
 blockId: string;
 item: ParsedPracticeExerciseItem;
 /** The letter of the chosen option; empty before the first choice. */
 selected: string;
 displayMode: LessonDisplayMode;
 speakable: boolean;
 onChoose: (choice: string) => void;
 feedback: ReactNode;
};

function choiceVariant(choice: string, selected: string, correctChoice: string) {
 if (choice !== selected) return "outline";
 return choice === correctChoice ? "success" : "destructive";
}

export function ExerciseFeedback({ evaluation }: { evaluation: PracticeAnswerEvaluation }) {
 const t = useTranslations("BusinessChinese");
 if (!evaluation.isAnswered) return null;
 const { isExactMatch, isKeywordMatch } = evaluation;
 return (
  <Badge
   variant={isExactMatch ? "success" : isKeywordMatch ? "info" : "warning"}
   size="lg"
   casing="natural"
   role="status"
   className="justify-self-start"
  >
   {t(
    isExactMatch
     ? "practice.feedback.correct"
     : isKeywordMatch
       ? "practice.feedback.keywordMatch"
       : "practice.feedback.incorrect",
   )}
  </Badge>
 );
}

export function ExerciseTrueFalseChoices({
 item,
 selected,
 onChoose,
 feedback,
 children,
}: Pick<ExerciseChoicesProps, "item" | "selected" | "onChoose" | "feedback"> & {
 children: ReactNode;
}) {
 return (
  <div className="flex min-w-0 flex-wrap items-center gap-2">
   {item.choices.map((choice) => {
    const { source, translation } = splitTrailingTranslation(choice.text);
    const Icon = source === "正确" ? Check : X;
    return (
     <Button
      key={choice.key}
      type="button"
      size="touch"
      variant={choiceVariant(choice.key, selected, item.correctChoice)}
      aria-pressed={selected === choice.key}
      onClick={() => onChoose(choice.key)}
     >
      <Icon className="size-3.5" aria-hidden="true" />
      <span>{translation || source}</span>
     </Button>
    );
   })}
   {feedback}
   {children}
  </div>
 );
}

export function ExerciseChoices({
 blockId,
 item,
 selected,
 displayMode,
 speakable,
 onChoose,
 feedback,
}: ExerciseChoicesProps) {
 const choices = item.choices.map((choice) => ({
  key: choice.key,
  ...splitTrailingTranslation(choice.text),
 }));
 const areShort = choices.every(({ source }) => source.length <= SHORT_OPTION_CHARACTERS);
 return (
  <div className="grid min-w-0 gap-2.5">
   <div
    className={cn(
     "grid min-w-0 gap-2.5",
     areShort && "grid-cols-[repeat(auto-fit,minmax(min(13rem,100%),1fr))]",
    )}
   >
    {choices.map(({ key, source, translation }) => (
     <div key={key} className="flex min-w-0 items-center gap-2.5">
      <Button
       type="button"
       size="icon"
       variant={choiceVariant(key, selected, item.correctChoice)}
       aria-pressed={selected === key}
       onClick={() => onChoose(key)}
      >{`${key}.`}</Button>
      <div className="grid min-w-0 flex-1 gap-0.5">
       <BusinessChineseText
        pronunciationId={`${blockId}:choice:${key}`}
        text={source}
        displayMode={displayMode}
        learnerContent
        speakable={speakable}
        variant="body"
       />
       {translation && displayMode.showMeaning ? (
        <TranslationText variant="bodySmall" tone="muted" leading="relaxed">
         {translation}
        </TranslationText>
       ) : null}
      </div>
     </div>
    ))}
   </div>
   {feedback}
  </div>
 );
}

export function ExerciseTextAnswer({
 tokens,
 tokenIndexes,
 text,
 canReset,
 onToggleToken,
 onTextChange,
 onCheck,
 onReset,
 feedback,
}: {
 /** The words of a sentence to put in order; empty for a typed answer. */
 tokens: readonly string[];
 tokenIndexes: readonly number[];
 text: string;
 canReset: boolean;
 onToggleToken: (index: number) => void;
 onTextChange: (text: string) => void;
 onCheck: () => void;
 onReset: () => void;
 feedback: ReactNode;
}) {
 const t = useTranslations("BusinessChinese");
 return (
  <div className="grid min-w-0 gap-2">
   {tokens.length > 0 ? (
    <div className="flex flex-wrap gap-2">
     {tokens.map((token, index) => (
      <Button
       key={`${index}:${token}`}
       type="button"
       size="touch"
       variant={tokenIndexes.includes(index) ? "active" : "outline"}
       aria-pressed={tokenIndexes.includes(index)}
       onClick={() => onToggleToken(index)}
      >
       {token}
      </Button>
     ))}
    </div>
   ) : null}
   <div className="flex min-w-0 flex-wrap items-center gap-2">
    <AnswerInput
     surface="card"
     className="min-w-0 flex-1"
     value={text}
     onChange={(event) => onTextChange(event.target.value)}
     onKeyDown={(event) => {
      if (event.key === "Enter" && !event.nativeEvent.isComposing && text.trim()) {
       event.preventDefault();
       onCheck();
      }
     }}
     placeholder={t("practice.inputPlaceholder")}
     aria-label={t("practice.inputPlaceholder")}
    />
    <Button
     type="button"
     size="touch"
     variant="secondary"
     disabled={!text.trim()}
     onClick={onCheck}
    >
     {t("practice.checkAnswer")}
    </Button>
    {canReset ? (
     <Button type="button" size="touch" variant="ghost" onClick={onReset}>
      {t("practice.resetAnswer")}
     </Button>
    ) : null}
   </div>
   {feedback}
  </div>
 );
}
