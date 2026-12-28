"use client";

import { memo, type ReactNode } from "react";
import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { TranslationText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { useAudioCueSequence } from "@/features/hanzihome/listening/AudioCueSequence";
import { AudioCueButton } from "@/features/hanzihome/listening/LessonAudioPlayer";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import { PreviousResultBadge } from "@/features/hanzihome/practice/saved-answers/PreviousResultBadge";
import { previousAnswersStore } from "@/features/hanzihome/practice/saved-answers/previous-answers-store";
import type { SavedAnswer } from "@/features/hanzihome/practice/saved-answers/saved-answers";
import { useRoundState } from "@/features/hanzihome/practice/saved-answers/useRoundState";
import { findTokenOrder } from "@/features/hanzihome/practice/token-order";
import {
 getChineseSpeechSegments,
 splitTrailingTranslation,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { cn } from "@/lib/utils";
import {
 ExerciseChoices,
 ExerciseFeedback,
 ExerciseTextAnswer,
 ExerciseTrueFalseChoices,
} from "./BusinessChineseExerciseAnswer";
import { SpeakableBusinessChineseText } from "./BusinessChineseText";
import { useLessonExerciseResults } from "./LessonExerciseResults";
import { evaluatePracticeAnswer, parseExercisePromptTurns } from "./business-chinese-study-utils";
import { readTextbookExercise, takesWrittenAnswer } from "./textbook-exercises";

type ExerciseProps = {
 block: TextbookLesson["sections"][number]["blocks"][number];
 displayMode: LessonDisplayMode;
 pairedAnswer?: string;
 speakable?: boolean;
};

/** What the learner did with an exercise since the page opened. */
type ExerciseWork = {
 /** Nothing before the first change: the saved answer stands. */
 answer?: { text: string; tokenIndexes: readonly number[]; isChecked: boolean };
 isRevealed: boolean;
};
const UNTOUCHED: ExerciseWork = { isRevealed: false };

/** An answer that was checked is saved and an empty one says nothing; only typed text would be lost. */
function keepUnsavedText({ answer }: ExerciseWork): ExerciseWork {
 return answer?.text && !answer.isChecked ? { answer, isRevealed: false } : UNTOUCHED;
}

function ExercisePromptHeader({
 blockId,
 displayPrompt,
 promptTranslation,
 promptSpeechSegments,
 audioCue,
 displayMode,
 speakable = true,
 previousResult,
}: {
 blockId: string;
 displayPrompt: string;
 promptTranslation: string;
 promptSpeechSegments: readonly string[];
 audioCue?: TextbookLesson["sections"][number]["blocks"][number]["audioCue"];
 displayMode: LessonDisplayMode;
 speakable?: boolean;
 previousResult: ReactNode;
}) {
 const t = useTranslations("BusinessChinese");
 const promptTurns = parseExercisePromptTurns(displayPrompt, promptTranslation);

 if (promptTurns.turns.length === 0) {
  return (
   <div className="flex min-w-0 items-start gap-2">
    <div className="grid min-w-0 flex-1 gap-1.5">
     <div className="flex min-w-0 flex-col items-start gap-x-3.5 gap-y-1.5 sm:flex-row sm:flex-wrap sm:items-end">
      <SpeakableBusinessChineseText
       pronunciationId={`${blockId}:prompt`}
       text={displayPrompt}
       displayMode={displayMode}
       compactHanzi
       learnerContent
       speakable={speakable}
       variant="body"
      />
      {previousResult ? <div className="sm:pb-2">{previousResult}</div> : null}
     </div>
     {promptTranslation && displayMode.showMeaning ? (
      <div className="border-l border-border-default pl-3">
       <TranslationText variant="bodySmall" tone="muted" leading="standard" wrapping="preWrap">
        {promptTranslation}
       </TranslationText>
      </div>
     ) : null}
    </div>
    {audioCue || promptSpeechSegments.length > 0 ? (
     <div className="flex shrink-0 items-center gap-1">
      {audioCue ? <AudioCueButton cue={audioCue} sequenceId={blockId} /> : null}
      {promptSpeechSegments.length > 0 ? (
       <MandarinSpeakButton
        text={promptSpeechSegments.join(" ")}
        segments={promptSpeechSegments}
        touchTarget
       />
      ) : null}
     </div>
    ) : null}
   </div>
  );
 }

 return (
  <div className="grid min-w-0 gap-2">
   <div className="flex min-w-0 items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1.5">
     {promptTurns.itemNumber ? (
      <Typography variant="label" tone="secondary" weight="semibold">
       {t("practice.itemNumber", { number: promptTurns.itemNumber.replace(/\.$/u, "") })}
      </Typography>
     ) : null}
     {previousResult}
    </div>
    {audioCue || promptSpeechSegments.length > 0 ? (
     <div className="flex shrink-0 items-center gap-1">
      {audioCue ? <AudioCueButton cue={audioCue} sequenceId={blockId} /> : null}
      {promptSpeechSegments.length > 0 ? (
       <MandarinSpeakButton
        text={promptSpeechSegments.join(" ")}
        segments={promptSpeechSegments}
        touchTarget
       />
      ) : null}
     </div>
    ) : null}
   </div>
   <div className="grid min-w-0 gap-1.5">
    {promptTurns.turns.map((turn, index) => (
     <div
      key={`${blockId}:turn:${index}`}
      className={
       turn.isQuestion
        ? "grid min-w-0 gap-1.5 px-2.5 pt-1 sm:px-3.5"
        : "grid min-w-0 gap-1.5 rounded-lg border border-border-subtle/70 bg-surface/40 px-2.5 py-2.5 sm:px-3.5 sm:py-3"
      }
     >
      {turn.speaker ? (
       <Typography
        variant="caption"
        tone={turn.isQuestion ? "accent" : "secondary"}
        weight="semibold"
       >
        {turn.isQuestion ? t("practice.questionLabel") : turn.speaker}
       </Typography>
      ) : null}
      <SpeakableBusinessChineseText
       pronunciationId={index === 0 ? `${blockId}:prompt` : `${blockId}:prompt:${index}`}
       text={turn.content}
       displayMode={displayMode}
       compactHanzi
       learnerContent
       speakable={speakable}
       variant="body"
      />
      {turn.translation && displayMode.showMeaning ? (
       <div className="border-l border-border-default pl-3">
        <TranslationText variant="bodySmall" tone="muted" leading="standard" wrapping="preWrap">
         {turn.translation}
        </TranslationText>
       </div>
      ) : null}
     </div>
    ))}
   </div>
  </div>
 );
}

function ExerciseAnswerPanel({
 blockId,
 answerLines,
 displayMode,
 speakable,
}: {
 blockId: string;
 answerLines: ReadonlyArray<{ source: string; translation: string }>;
 displayMode: LessonDisplayMode;
 speakable: boolean;
}) {
 return (
  <div className="rounded-lg bg-surface-muted/50 px-2 py-1.5">
   {answerLines.map(({ source, translation }, index) => (
    <div key={`${blockId}:answer:${index}`}>
     <SpeakableBusinessChineseText
      pronunciationId={index === 0 ? `${blockId}:answer` : `${blockId}:answer:${index}`}
      text={source}
      displayMode={displayMode}
      compactHanzi
      learnerContent
      speakable={speakable}
      variant="body"
     />
     {translation && displayMode.showMeaning ? (
      <TranslationText variant="body" tone="muted" weight="medium" leading="relaxed">
       {translation}
      </TranslationText>
     ) : null}
    </div>
   ))}
  </div>
 );
}

/** One exercise. It opens with the learner's last saved answer unless the switch hides those. */
export function BusinessChineseExercise(props: ExerciseProps) {
 const { answers, record } = useLessonExerciseResults();
 const isShown = useSelector(previousAnswersStore, (state) => state.isShown);
 const saved = isShown ? answers.get(props.block.id) : undefined;
 return (
  <ExerciseItem
   {...props}
   savedText={saved?.answer.text}
   savedScore={saved?.score}
   savedAt={saved?.created_at}
   onRecord={record}
  />
 );
}

/** Takes the saved answer apart: a new answer to one exercise leaves the other ones on the page alone. */
const ExerciseItem = memo(function ExerciseItem({
 block,
 displayMode,
 pairedAnswer,
 speakable = true,
 savedText,
 savedScore = null,
 savedAt,
 onRecord,
}: ExerciseProps & {
 savedText?: string;
 savedScore?: SavedAnswer<string>["score"];
 savedAt?: string;
 onRecord: ReturnType<typeof useLessonExerciseResults>["record"];
}) {
 const t = useTranslations("BusinessChinese");
 const isCuePlaying = useAudioCueSequence().activeId === block.id;
 const { state: work, update: updateWork } = useRoundState(UNTOUCHED, keepUnsavedText);

 const { item: parsed, answer } = readTextbookExercise(block, pairedAnswer);
 const isTrueFalse =
  parsed.choices.length === 2 &&
  parsed.choices[0]?.text.startsWith("正确") &&
  parsed.choices[1]?.text.startsWith("错误");

 const text = work.answer?.text ?? savedText ?? "";
 const tokenIndexes = work.answer?.tokenIndexes ?? findTokenOrder(parsed.reorderTokens, text);
 const isChecked = work.answer?.isChecked ?? false;
 const answerVisible = displayMode.showAnswers || work.isRevealed;

 const canSpeak = speakable && !block.audioCue;
 const promptSpeechSegments = canSpeak ? getChineseSpeechSegments(parsed.displayPrompt) : [];

 const evaluate = (nextText: string) =>
  parsed.choices.length > 0
   ? {
      isAnswered: nextText !== "",
      isExactMatch: nextText === parsed.correctChoice,
      isKeywordMatch: false,
     }
   : evaluatePracticeAnswer(nextText, parsed);
 const check = (nextText: string) => {
  const { isAnswered, isExactMatch, isKeywordMatch } = evaluate(nextText);
  if (!isAnswered) return;
  updateWork((current) => ({
   ...current,
   answer: { text: nextText, tokenIndexes, isChecked: true },
  }));
  // Checking the same answer again, or a restored one as it was, is no new attempt.
  const isRepeated = nextText === text && (isChecked || !work.answer);
  if (!isRepeated) onRecord(block.id, nextText, isExactMatch || isKeywordMatch ? 100 : 0);
 };
 const edit = (nextText: string, nextTokenIndexes: readonly number[]) =>
  updateWork((current) => ({
   ...current,
   answer: { text: nextText, tokenIndexes: nextTokenIndexes, isChecked: false },
  }));
 const toggleToken = (index: number) => {
  const nextTokenIndexes = tokenIndexes.includes(index)
   ? tokenIndexes.filter((selectedIndex) => selectedIndex !== index)
   : [...tokenIndexes, index];
  edit(
   nextTokenIndexes.map((selectedIndex) => parsed.reorderTokens[selectedIndex]).join(""),
   nextTokenIndexes,
  );
 };

 const feedback = isChecked ? <ExerciseFeedback evaluation={evaluate(text)} /> : null;
 const revealButton = displayMode.showAnswers ? null : (
  <Button
   type="button"
   variant="ghost"
   size="compact"
   className="justify-self-start"
   aria-expanded={work.isRevealed}
   onClick={() => updateWork((current) => ({ ...current, isRevealed: !current.isRevealed }))}
  >
   {work.isRevealed ? t("actions.hideAnswer") : t("actions.showAnswer")}
  </Button>
 );

 return (
  <article
   id={block.id}
   data-textbook-block={block.id}
   data-audio-cue-target={block.audioCue ? block.id : undefined}
   className={cn(
    "grid min-w-0 scroll-mt-24 gap-2 border-t border-border-subtle pt-2 transition-colors",
    isCuePlaying && "rounded-lg bg-primary/10",
   )}
  >
   <ExercisePromptHeader
    blockId={block.id}
    displayPrompt={parsed.displayPrompt}
    promptTranslation={block.translation?.trim() ?? ""}
    promptSpeechSegments={promptSpeechSegments}
    audioCue={block.audioCue}
    displayMode={displayMode}
    speakable={canSpeak}
    previousResult={
     savedAt && !isChecked ? <PreviousResultBadge score={savedScore} answeredAt={savedAt} /> : null
    }
   />
   {parsed.keywordHint ? (
    <Badge variant="accent" size="md" casing="natural">
     {t("practice.keywordHint", { keyword: parsed.keywordHint })}
    </Badge>
   ) : null}
   {isTrueFalse ? (
    <ExerciseTrueFalseChoices item={parsed} selected={text} onChoose={check} feedback={feedback}>
     {revealButton}
    </ExerciseTrueFalseChoices>
   ) : parsed.choices.length > 0 ? (
    <ExerciseChoices
     blockId={block.id}
     item={parsed}
     selected={text}
     displayMode={displayMode}
     speakable={canSpeak}
     onChoose={check}
     feedback={feedback}
    />
   ) : takesWrittenAnswer(parsed) ? (
    <ExerciseTextAnswer
     tokens={parsed.reorderTokens}
     tokenIndexes={tokenIndexes}
     text={text}
     canReset={text !== ""}
     onToggleToken={toggleToken}
     onTextChange={(nextText) => edit(nextText, nextText ? tokenIndexes : [])}
     onCheck={() => check(text)}
     onReset={() => edit("", [])}
     feedback={feedback}
    />
   ) : null}
   {isTrueFalse ? null : revealButton}
   {answerVisible ? (
    <ExerciseAnswerPanel
     blockId={block.id}
     answerLines={answer.split("\n").map((line) => splitTrailingTranslation(line))}
     displayMode={displayMode}
     speakable={canSpeak}
    />
   ) : null}
  </article>
 );
});
