"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { AnswerInput } from "@/components/ui/forms/answer-input";
import { TranslationText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { useAudioCueSequence } from "@/features/hanzihome/listening/AudioCueSequence";
import { AudioCueButton } from "@/features/hanzihome/listening/LessonAudioPlayer";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import {
 getChineseSpeechSegments,
 splitTrailingTranslation,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { cn } from "@/lib/utils";
import { BusinessChineseText, SpeakableBusinessChineseText } from "./BusinessChineseText";
import { useLessonExerciseResults } from "./LessonExerciseResults";
import {
 evaluatePracticeAnswer,
 parseExercisePromptTurns,
 parsePracticeExerciseItem,
 splitBusinessChineseExercise,
 type PracticeAnswerEvaluation,
} from "./business-chinese-study-utils";

function ExercisePromptHeader({
 blockId,
 displayPrompt,
 promptTranslation,
 promptSpeechSegments,
 audioCue,
 displayMode,
 speakable = true,
}: {
 blockId: string;
 displayPrompt: string;
 promptTranslation: string;
 promptSpeechSegments: readonly string[];
 audioCue?: TextbookLesson["sections"][number]["blocks"][number]["audioCue"];
 displayMode: LessonDisplayMode;
 speakable?: boolean;
}) {
 const t = useTranslations("BusinessChinese");
 const promptTurns = parseExercisePromptTurns(displayPrompt, promptTranslation);

 if (promptTurns.turns.length === 0) {
  return (
   <div className="flex min-w-0 items-start gap-2">
    <div className="grid min-w-0 flex-1 gap-1.5">
     <SpeakableBusinessChineseText
      pronunciationId={`${blockId}:prompt`}
      text={displayPrompt}
      displayMode={displayMode}
      compactHanzi
      learnerContent
      speakable={speakable}
      variant="body"
     />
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
    {promptTurns.itemNumber ? (
     <Typography variant="label" tone="secondary" weight="semibold">
      {t("practice.itemNumber", { number: promptTurns.itemNumber.replace(/\.$/u, "") })}
     </Typography>
    ) : (
     <span />
    )}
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

export function BusinessChineseExercise({
 block,
 displayMode,
 pairedAnswer = "",
 speakable = true,
}: {
 block: TextbookLesson["sections"][number]["blocks"][number];
 displayMode: LessonDisplayMode;
 pairedAnswer?: string;
 speakable?: boolean;
}) {
 const t = useTranslations("BusinessChinese");
 const [revealed, setRevealed] = useState(false);
 const { prompt, answer } = pairedAnswer
  ? { prompt: block.text, answer: pairedAnswer }
  : splitBusinessChineseExercise(block.text);
 const parsed = parsePracticeExerciseItem(prompt, answer);
 const [draft, setDraft] = useState("");
 const [selectedTokenIndexes, setSelectedTokenIndexes] = useState<readonly number[]>([]);
 const [selectedChoice, setSelectedChoice] = useState("");
 const [evaluation, setEvaluation] = useState<PracticeAnswerEvaluation>(() =>
  evaluatePracticeAnswer("", parsed),
 );
 const answerVisible = displayMode.showAnswers || revealed;
 const canSpeak = speakable && !block.audioCue;
 const promptSpeechSegments = canSpeak ? getChineseSpeechSegments(parsed.displayPrompt) : [];
 const promptTranslation = block.translation?.trim() ?? "";
 const isTrueFalseChoice =
  parsed.choices.length === 2 &&
  parsed.choices[0]?.text.startsWith("正确") &&
  parsed.choices[1]?.text.startsWith("错误");
 const answerLines = answerVisible
  ? answer.split("\n").map((line) => splitTrailingTranslation(line))
  : [];
 const results = useLessonExerciseResults();
 const isCuePlaying = useAudioCueSequence().activeId === block.id;
 const previousCorrect = results.latestByBlock.get(block.id);
 const handleCheck = () => {
  const next = evaluatePracticeAnswer(draft, parsed);
  setEvaluation(next);
  if (next.isAnswered) results.record(block.id, next.isExactMatch || next.isKeywordMatch, draft);
 };
 const handleChoice = (choice: string) => {
  setSelectedChoice(choice);
  results.record(block.id, choice === parsed.correctChoice, choice);
 };
 const handleReset = () => {
  setDraft("");
  setSelectedTokenIndexes([]);
  setEvaluation(evaluatePracticeAnswer("", parsed));
 };
 const toggleToken = (index: number) => {
  const nextTokenIndexes = selectedTokenIndexes.includes(index)
   ? selectedTokenIndexes.filter((selectedIndex) => selectedIndex !== index)
   : [...selectedTokenIndexes, index];
  setSelectedTokenIndexes(nextTokenIndexes);
  setDraft(nextTokenIndexes.map((selectedIndex) => parsed.reorderTokens[selectedIndex]).join(""));
  setEvaluation(evaluatePracticeAnswer("", parsed));
 };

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
    promptTranslation={promptTranslation}
    promptSpeechSegments={promptSpeechSegments}
    audioCue={block.audioCue}
    displayMode={displayMode}
    speakable={canSpeak}
   />
   {previousCorrect !== undefined ? (
    <Badge variant={previousCorrect ? "success" : "warning"} size="md" casing="natural">
     {t(previousCorrect ? "practice.previous.correct" : "practice.previous.incorrect")}
    </Badge>
   ) : null}
   {parsed.keywordHint ? (
    <Badge variant="accent" size="md" casing="natural">
     {t("practice.keywordHint", { keyword: parsed.keywordHint })}
    </Badge>
   ) : null}
   {isTrueFalseChoice ? (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     {parsed.choices.map((choice) => {
      const choiceText = splitTrailingTranslation(choice.text);
      const isTrueOption = choiceText.source === "正确";
      return (
       <Button
        key={choice.key}
        type="button"
        size="compact"
        variant={
         selectedChoice === choice.key
          ? choice.key === parsed.correctChoice
           ? "success"
           : "destructive"
          : "outline"
        }
        aria-pressed={selectedChoice === choice.key}
        onClick={() => handleChoice(choice.key)}
       >
        {isTrueOption ? (
         <Check className="size-3.5" aria-hidden="true" />
        ) : (
         <X className="size-3.5" aria-hidden="true" />
        )}
        <span>{choiceText.translation || choiceText.source}</span>
       </Button>
      );
     })}
     {selectedChoice ? (
      <Badge
       variant={selectedChoice === parsed.correctChoice ? "success" : "warning"}
       size="md"
       casing="natural"
       role="status"
      >
       {t(
        selectedChoice === parsed.correctChoice
         ? "practice.feedback.correct"
         : "practice.feedback.incorrect",
       )}
      </Badge>
     ) : null}
     {!displayMode.showAnswers ? (
      <Button
       type="button"
       variant="ghost"
       size="compact"
       aria-expanded={revealed}
       onClick={() => setRevealed((current) => !current)}
      >
       {revealed ? t("actions.hideAnswer") : t("actions.showAnswer")}
      </Button>
     ) : null}
    </div>
   ) : parsed.choices.length > 0 ? (
    <div className="grid min-w-0 gap-2">
     {parsed.choices.map((choice) => {
      const choiceText = splitTrailingTranslation(choice.text);
      return (
       <div key={choice.key} className="flex min-w-0 items-start gap-2">
        <Button
         type="button"
         size="compact"
         variant={
          selectedChoice === choice.key
           ? choice.key === parsed.correctChoice
            ? "success"
            : "destructive"
           : "outline"
         }
         aria-pressed={selectedChoice === choice.key}
         onClick={() => handleChoice(choice.key)}
        >{`${choice.key}.`}</Button>
        <div className="grid min-w-0 flex-1 gap-0.5">
         <BusinessChineseText
          pronunciationId={`${block.id}:choice:${choice.key}`}
          text={choiceText.source}
          displayMode={displayMode}
          learnerContent
          speakable={canSpeak}
          variant="body"
         />
         {choiceText.translation && displayMode.showMeaning ? (
          <TranslationText variant="bodySmall" tone="muted" leading="relaxed">
           {choiceText.translation}
          </TranslationText>
         ) : null}
        </div>
       </div>
      );
     })}
     {selectedChoice ? (
      <Badge
       variant={selectedChoice === parsed.correctChoice ? "success" : "warning"}
       size="md"
       casing="natural"
       role="status"
      >
       {t(
        selectedChoice === parsed.correctChoice
         ? "practice.feedback.correct"
         : "practice.feedback.incorrect",
       )}
      </Badge>
     ) : null}
    </div>
   ) : parsed.hasBlank || parsed.reorderTokens.length > 0 || Boolean(parsed.keywordHint) ? (
    <div className="grid min-w-0 gap-2">
     {parsed.reorderTokens.length > 0 ? (
      <div className="flex flex-wrap gap-2">
       {parsed.reorderTokens.map((token, index) => (
        <Button
         key={`${index}:${token}`}
         type="button"
         size="compact"
         variant={selectedTokenIndexes.includes(index) ? "secondary" : "outline"}
         aria-pressed={selectedTokenIndexes.includes(index)}
         onClick={() => toggleToken(index)}
        >
         {token}
        </Button>
       ))}
      </div>
     ) : null}
     <div className="flex min-w-0 flex-wrap items-center gap-2">
      <AnswerInput
       density="compact"
       surface="card"
       className="min-w-0 flex-1"
       value={draft}
       onChange={(event) => {
        setDraft(event.target.value);
        if (!event.target.value) setSelectedTokenIndexes([]);
        setEvaluation(evaluatePracticeAnswer("", parsed));
       }}
       onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing && draft.trim()) {
         event.preventDefault();
         handleCheck();
        }
       }}
       placeholder={t("practice.inputPlaceholder")}
       aria-label={t("practice.inputPlaceholder")}
      />
      <Button
       type="button"
       size="compact"
       variant="secondary"
       disabled={!draft.trim()}
       onClick={handleCheck}
      >
       {t("practice.checkAnswer")}
      </Button>
      {draft || evaluation.isAnswered ? (
       <Button type="button" size="compact" variant="ghost" onClick={handleReset}>
        {t("practice.resetAnswer")}
       </Button>
      ) : null}
     </div>
     {evaluation.isAnswered ? (
      <Badge
       variant={
        evaluation.isExactMatch ? "success" : evaluation.isKeywordMatch ? "info" : "warning"
       }
       size="md"
       casing="natural"
       role="status"
      >
       {t(
        evaluation.isExactMatch
         ? "practice.feedback.correct"
         : evaluation.isKeywordMatch
           ? "practice.feedback.keywordMatch"
           : "practice.feedback.incorrect",
       )}
      </Badge>
     ) : null}
    </div>
   ) : null}
   {!displayMode.showAnswers && !isTrueFalseChoice ? (
    <Button
     type="button"
     variant="ghost"
     size="compact"
     className="justify-self-start"
     aria-expanded={revealed}
     onClick={() => setRevealed((current) => !current)}
    >
     {revealed ? t("actions.hideAnswer") : t("actions.showAnswer")}
    </Button>
   ) : null}
   {answerVisible ? (
    <ExerciseAnswerPanel
     blockId={block.id}
     answerLines={answerLines}
     displayMode={displayMode}
     speakable={canSpeak}
    />
   ) : null}
  </article>
 );
}
