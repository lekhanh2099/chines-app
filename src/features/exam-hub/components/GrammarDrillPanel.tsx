"use client";

import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react";
import { MapPin, Tags } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Card } from "@/components/ui/layout/card";
import { Separator } from "@/components/ui/layout/separator";
import type { ExerciseAnswer } from "@/features/hanzihome/practice/saved-answers/useExerciseAnswers";
import { useRoundState } from "@/features/hanzihome/practice/saved-answers/useRoundState";
import type { IOption } from "@/types/option";
import { filterPosChoiceItems, filterPositionChoiceItems } from "../model/exam-hub-data";
import {
 type ChoiceLetter,
 ChoiceLetterSchema,
 type ExamStudyMode,
 ExamStudyModeSchema,
 type GrammarDrillsDataset,
 type PosChoiceItem,
 type PositionChoiceItem,
} from "../model/exam-hub.schema";
import { SessionItemOutcomeSchema, useExamPracticeSession } from "../model/useExamPracticeSession";
import { useExamResults } from "../model/useExamResults";
import { ExamPositionSentence, ExamTermHighlightText } from "./ExamHighlightedText";
import { ExamPracticeSessionShell } from "./ExamPracticeSessionShell";
import { ExamPreviousResult, ExamSavedAnswersStrip } from "./ExamSavedAnswersStrip";
import { ExamEmptyResult, ExamSourceLabel } from "./ExamSourceBadge";
import { ExamStudyToolbar } from "./ExamStudyToolbar";

const GrammarDrillSubTabSchema = z.enum(["position", "pos"]);
type GrammarDrillSubTab = z.infer<typeof GrammarDrillSubTabSchema>;

const CHOICE_LETTERS: readonly ChoiceLetter[] = [
 ChoiceLetterSchema.enum.A,
 ChoiceLetterSchema.enum.B,
 ChoiceLetterSchema.enum.C,
 ChoiceLetterSchema.enum.D,
];

/** The options that the learner chose since the panel opened, by item id. */
const NO_CHOICES: Readonly<Record<string, ChoiceLetter>> = {};

function keyToChoiceLetter(key: string): ChoiceLetter | undefined {
 const upper = key.toUpperCase();
 if (upper === "A" || key === "1") return ChoiceLetterSchema.enum.A;
 if (upper === "B" || key === "2") return ChoiceLetterSchema.enum.B;
 if (upper === "C" || key === "3") return ChoiceLetterSchema.enum.C;
 if (upper === "D" || key === "4") return ChoiceLetterSchema.enum.D;
 return undefined;
}

function buildPositionLessonOptions(
 items: readonly PositionChoiceItem[],
 allLabel: string,
): IOption[] {
 const seen = new Map<string, string>();
 for (const item of items) {
  if (!seen.has(item.lessonKey)) seen.set(item.lessonKey, item.lessonLabel);
 }
 return [
  { value: "all", label: allLabel },
  ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
 ];
}

function computeDrillScore(
 items: readonly { id: string; answer: ChoiceLetter }[],
 selectedAnswers: Readonly<Record<string, ChoiceLetter>>,
) {
 let answered = 0;
 let correct = 0;
 for (const item of items) {
  const chosen = selectedAnswers[item.id];
  if (chosen !== undefined) {
   answered += 1;
   if (chosen === item.answer) correct += 1;
  }
 }
 return { answered, correct };
}

/** An earlier choice shows whether it was right, but not which option was. */
function choiceVariant({
 isRight,
 isPicked,
 isRevealed,
}: {
 isRight: boolean;
 isPicked: boolean;
 isRevealed: boolean;
}) {
 if (isRight && (isRevealed || isPicked)) return "active";
 return isPicked ? "destructive" : "outline";
}

function PositionChoiceCard({
 item,
 index,
 selected,
 previousAnswer,
 isQuickReview,
 showExplanations,
 focusSession = false,
 onSelect,
}: {
 item: PositionChoiceItem;
 index: number;
 selected?: ChoiceLetter;
 previousAnswer?: ExerciseAnswer;
 isQuickReview: boolean;
 showExplanations: boolean;
 focusSession?: boolean;
 onSelect: (item: PositionChoiceItem, letter: ChoiceLetter) => void;
}) {
 const t = useTranslations("ExamHub");
 const isRevealed = isQuickReview || selected !== undefined;
 const isCorrect = selected === item.answer;

 return (
  <Card variant="default" padding={focusSession ? "lg" : "md"} className="grid min-w-0 gap-3">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {item.lessonLabel} · {index + 1}
     </Typography>
     <Typography as="span" variant="caption" tone="muted">
      ·
     </Typography>
     <ExamSourceLabel source={item.source} />
     <span className="inline-flex items-center gap-1.5 rounded-md border border-border-default bg-bg-subtle px-2.5 py-0.5 text-xs font-medium text-text-secondary">
      <span>{t("grammarDrills.targetWordLabel")}:</span>
      <span lang="zh-CN" className="font-hanzi text-lg font-semibold text-danger-text">
       {item.word}
      </span>
     </span>
     <ExamPreviousResult answer={selected ? undefined : previousAnswer} />
    </div>

    <div className="flex items-center gap-1.5">
     {isRevealed ? (
      selected !== undefined ? (
       <Typography
        as="span"
        variant="caption"
        tone={isCorrect ? "success" : "danger"}
        weight="semibold"
       >
        {isCorrect
         ? t("grammarDrills.correctBadge", { answer: item.answer })
         : t("grammarDrills.incorrectBadge", { answer: item.answer })}
       </Typography>
      ) : (
       <Typography as="span" variant="caption" tone="success" weight="semibold">
        {t("grammarDrills.answerBadge", { answer: item.answer })}
       </Typography>
      )
     ) : null}
    </div>
   </div>

   <div className="min-w-0">
    <ExamPositionSentence
     sentence={item.sentence}
     revealedAnswer={isRevealed ? item.answer : undefined}
     selectedAnswer={selected}
     focus={focusSession}
    />
   </div>

   {!isQuickReview ? (
    <div className="flex flex-wrap items-center gap-2">
     {CHOICE_LETTERS.map((letter) => {
      const isPicked = (selected ?? previousAnswer?.answer.text) === letter;
      return (
       <Button
        key={`${item.id}-${letter}`}
        type="button"
        variant={choiceVariant({ isRight: letter === item.answer, isPicked, isRevealed })}
        size="compact"
        aria-label={t("grammarDrills.chooseOptionAria", { letter })}
        aria-pressed={isPicked}
        onClick={() => onSelect(item, letter)}
       >
        <span>{letter}</span>
       </Button>
      );
     })}
    </div>
   ) : null}

   {isRevealed ? (
    <div className="grid min-w-0 gap-2.5">
     <Separator />
     <div className="grid min-w-0 gap-1.5">
      <Typography as="div" variant="caption" tone="success" weight="semibold">
       {t("grammarDrills.completedSentenceLabel")}
      </Typography>
      <ExamTermHighlightText
       text={item.completedSentence}
       terms={[item.word]}
       hanzi
       focus={focusSession}
      />
     </div>

     <Typography as="p" variant="bodySmall" tone="secondary">
      {item.viMeaning}
     </Typography>

     {showExplanations ? (
      <div className="grid min-w-0 gap-1">
       <Typography as="div" variant="caption" tone="muted" weight="semibold">
        {t("grammarDrills.explanationLabel")}
       </Typography>
       <Typography as="p" variant="bodySmall" tone="default">
        {item.explanation}
       </Typography>
      </div>
     ) : null}
    </div>
   ) : null}
  </Card>
 );
}

function PosChoiceCard({
 item,
 index,
 selected,
 previousAnswer,
 isQuickReview,
 showExplanations,
 focusSession = false,
 onSelect,
}: {
 item: PosChoiceItem;
 index: number;
 selected?: ChoiceLetter;
 previousAnswer?: ExerciseAnswer;
 isQuickReview: boolean;
 showExplanations: boolean;
 focusSession?: boolean;
 onSelect: (item: PosChoiceItem, letter: ChoiceLetter) => void;
}) {
 const t = useTranslations("ExamHub");
 const isRevealed = isQuickReview || selected !== undefined;
 const isCorrect = selected === item.answer;

 return (
  <Card variant="default" padding={focusSession ? "lg" : "md"} className="grid min-w-0 gap-3">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {t("sources.review-1-6")} · {index + 1}
     </Typography>
     <span className="inline-flex items-center gap-1.5 rounded-md border border-border-default bg-bg-subtle px-2.5 py-0.5 text-xs font-medium text-text-secondary">
      <span>{t("grammarDrills.posTargetLabel")}:</span>
      <span lang="zh-CN" className="font-hanzi text-lg font-semibold text-danger-text">
       {item.targetWord}
      </span>
     </span>
     <ExamPreviousResult answer={selected ? undefined : previousAnswer} />
    </div>

    <div className="flex items-center gap-1.5">
     {isRevealed ? (
      selected !== undefined ? (
       <Typography
        as="span"
        variant="caption"
        tone={isCorrect ? "success" : "danger"}
        weight="semibold"
       >
        {isCorrect
         ? t("grammarDrills.correctBadge", { answer: item.answerLabel })
         : t("grammarDrills.incorrectBadge", { answer: item.answerLabel })}
       </Typography>
      ) : (
       <Typography as="span" variant="caption" tone="success" weight="semibold">
        {t("grammarDrills.answerBadge", { answer: item.answerLabel })}
       </Typography>
      )
     ) : null}
    </div>
   </div>

   <div className="min-w-0">
    <ExamTermHighlightText
     text={item.sentence}
     terms={[item.targetWord]}
     tone="target-red"
     hanzi
     focus={focusSession}
    />
   </div>

   <div className="grid min-w-0 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
    {item.options.map((opt) => {
     const isPicked = (selected ?? previousAnswer?.answer.text) === opt.letter;
     return (
      <Button
       key={`${item.id}-${opt.letter}`}
       type="button"
       variant={choiceVariant({ isRight: opt.letter === item.answer, isPicked, isRevealed })}
       size="compact"
       disabled={isQuickReview}
       aria-label={t("grammarDrills.chooseOptionAria", { letter: opt.letter })}
       aria-pressed={isPicked}
       onClick={() => onSelect(item, opt.letter)}
      >
       <span lang="zh-CN" className="font-hanzi text-base">
        {opt.letter}. {opt.label}
       </span>
      </Button>
     );
    })}
   </div>

   {isRevealed ? (
    <div className="grid min-w-0 gap-2">
     <Separator />
     <Typography as="p" variant="bodySmall" tone="secondary">
      {item.viMeaning}
     </Typography>

     {showExplanations ? (
      <div className="grid min-w-0 gap-1">
       <Typography as="div" variant="caption" tone="muted" weight="semibold">
        {t("grammarDrills.explanationLabel")}
       </Typography>
       <Typography as="p" variant="bodySmall" tone="default">
        {item.explanation}
       </Typography>
      </div>
     ) : null}
    </div>
   ) : null}
  </Card>
 );
}

function GrammarDrillSession<T extends { id: string }>({
 session,
 isAnswered,
 showExplanations,
 onShowExplanationsChange,
 onStartAgain,
 children,
}: {
 session: ReturnType<typeof useExamPracticeSession<T>>;
 /** Whether the current question has a choice. */
 isAnswered: boolean;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
 onStartAgain: () => void;
 children: ReactNode;
}) {
 const t = useTranslations("ExamHub");
 return (
  <ExamPracticeSessionShell
   currentIndex={session.currentIndex}
   total={session.stats.total}
   answeredCount={session.stats.answeredCount}
   correctCount={session.stats.correctCount}
   retryCount={session.stats.retryIds.length}
   isCompleted={session.isCompleted}
   canAdvance={isAnswered}
   smartHint={isAnswered ? t("session.hintPressNext") : t("session.hintGrammarKeys")}
   showExplanations={showExplanations}
   onShowExplanationsChange={onShowExplanationsChange}
   onPrev={session.prev}
   onNext={session.next}
   onShuffle={session.shuffle}
   onRestart={() => {
    onStartAgain();
    session.restart();
   }}
   onRetryNeedsReview={() => {
    onStartAgain();
    session.retryNeedsReview();
   }}
   onExit={session.exit}
  >
   {children}
  </ExamPracticeSessionShell>
 );
}

export function GrammarDrillPanel({
 data,
 mode,
 onModeChange,
 showExplanations,
 onShowExplanationsChange,
}: {
 data: GrammarDrillsDataset;
 mode: ExamStudyMode;
 onModeChange: (nextMode: ExamStudyMode) => void;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
}) {
 const t = useTranslations("ExamHub");
 const [subTab, setSubTab] = useState<GrammarDrillSubTab>(GrammarDrillSubTabSchema.enum.position);
 const [lessonKey, setLessonKey] = useState("all");
 const [source, setSource] = useState("all");
 const [query, setQuery] = useState("");
 // A choice is checked at once, so nothing of it is left to keep when the switch moves.
 const { state: selectedAnswers, update: updateSelectedAnswers } = useRoundState(
  NO_CHOICES,
  () => NO_CHOICES,
 );

 const isQuickReview = mode === ExamStudyModeSchema.enum["quick-review"];
 const isPositionTab = subTab === GrammarDrillSubTabSchema.enum.position;

 const positionSession = useExamPracticeSession(data.positionChoices);
 const posSession = useExamPracticeSession(data.posChoices);
 const { isActive, isCompleted } = isPositionTab ? positionSession : posSession;
 const { shownAnswers, record, ...results } = useExamResults({ isSession: isActive });

 const lessonOptions = useMemo(
  () => buildPositionLessonOptions(data.positionChoices, t("filters.lessonAll")),
  [data.positionChoices, t],
 );

 const sourceOptions = useMemo<IOption[]>(
  () => [
   { value: "all", label: t("filters.sourceAll") },
   { value: "review-1-6", label: t("sources.review-1-6") },
   { value: "class-set", label: t("sources.class-set") },
  ],
  [t],
 );

 const filteredPosition = useMemo(
  () => filterPositionChoiceItems(data.positionChoices, { lessonKey, source, query }),
  [data.positionChoices, lessonKey, source, query],
 );

 const filteredPos = useMemo(
  () => filterPosChoiceItems(data.posChoices, query),
  [data.posChoices, query],
 );

 const scoreStats = useMemo(
  () => computeDrillScore(isPositionTab ? data.positionChoices : data.posChoices, selectedAnswers),
  [data.posChoices, data.positionChoices, isPositionTab, selectedAnswers],
 );

 const choose = (
  { id, answer }: Pick<PositionChoiceItem, "id" | "answer">,
  letter: ChoiceLetter,
  markOutcome: typeof positionSession.markOutcome,
 ) => {
  const isCorrect = letter === answer;
  updateSelectedAnswers((current) => ({ ...current, [id]: letter }));
  markOutcome(
   id,
   isCorrect ? SessionItemOutcomeSchema.enum.correct : SessionItemOutcomeSchema.enum.reviewed,
  );
  // Choosing the same option again, or the restored one, is no new attempt.
  if (letter !== (selectedAnswers[id] ?? shownAnswers.get(id)?.answer.text)) {
   record(id, letter, isCorrect);
  }
 };
 const handleSelectPosition = (item: PositionChoiceItem, letter: ChoiceLetter) =>
  choose(item, letter, positionSession.markOutcome);
 const handleSelectPos = (item: PosChoiceItem, letter: ChoiceLetter) =>
  choose(item, letter, posSession.markOutcome);

 const answerWithKey = useEffectEvent((event: KeyboardEvent) => {
  const letter = keyToChoiceLetter(event.key);
  if (letter === undefined || event.metaKey || event.ctrlKey || event.altKey) {
   return;
  }
  if (isPositionTab && positionSession.currentItem !== undefined) {
   event.preventDefault();
   handleSelectPosition(positionSession.currentItem, letter);
  } else if (!isPositionTab && posSession.currentItem !== undefined) {
   event.preventDefault();
   handleSelectPos(posSession.currentItem, letter);
  }
 });
 const isAnswering = isActive && !isCompleted;
 useEffect(() => {
  if (!isAnswering) {
   return;
  }
  const onKeyDown = (event: KeyboardEvent) => answerWithKey(event);
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
 }, [isAnswering]);

 const startPositionSession = (items: readonly PositionChoiceItem[]) => {
  updateSelectedAnswers(() => NO_CHOICES);
  positionSession.start(items);
 };
 const startPosSession = (items: readonly PosChoiceItem[]) => {
  updateSelectedAnswers(() => NO_CHOICES);
  posSession.start(items);
 };

 const sessionProps = {
  showExplanations,
  onShowExplanationsChange,
  onStartAgain: () => updateSelectedAnswers(() => NO_CHOICES),
 };

 if (isPositionTab && positionSession.isActive) {
  const current = positionSession.currentItem;
  const selected = current && selectedAnswers[current.id];

  return (
   <GrammarDrillSession {...sessionProps} session={positionSession} isAnswered={Boolean(selected)}>
    {current ? (
     <PositionChoiceCard
      item={current}
      index={positionSession.currentIndex}
      selected={selected}
      isQuickReview={false}
      showExplanations={showExplanations}
      focusSession
      onSelect={handleSelectPosition}
     />
    ) : null}
   </GrammarDrillSession>
  );
 }

 if (!isPositionTab && posSession.isActive) {
  const current = posSession.currentItem;
  const selected = current && selectedAnswers[current.id];

  return (
   <GrammarDrillSession {...sessionProps} session={posSession} isAnswered={Boolean(selected)}>
    {current ? (
     <PosChoiceCard
      item={current}
      index={posSession.currentIndex}
      selected={selected}
      isQuickReview={false}
      showExplanations={showExplanations}
      focusSession
      onSelect={handleSelectPos}
     />
    ) : null}
   </GrammarDrillSession>
  );
 }

 return (
  <div className="grid min-w-0 gap-3.5">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5">
    <div className="min-w-0">
     <SegmentedControl
      aria-label={t("grammarDrills.subtabsAria")}
      value={subTab}
      onChange={(next) => {
       setSubTab(next);
       setLessonKey("all");
       setSource("all");
      }}
      items={[
       {
        key: GrammarDrillSubTabSchema.enum.position,
        label: t("grammarDrills.positionTab", { count: data.positionChoices.length }),
        icon: MapPin,
       },
       {
        key: GrammarDrillSubTabSchema.enum.pos,
        label: t("grammarDrills.posTab", { count: data.posChoices.length }),
        icon: Tags,
       },
      ]}
     />
    </div>

    {/* The strip below counts for a learner whose answers are saved. */}
    {!isQuickReview && results.status === "hidden" && scoreStats.answered > 0 ? (
     <Typography as="span" variant="caption" tone="success" weight="semibold">
      {t("grammarDrills.scoreSummary", {
       correct: scoreStats.correct,
       answered: scoreStats.answered,
      })}
     </Typography>
    ) : null}
   </div>

   <ExamStudyToolbar
    mode={mode}
    onModeChange={onModeChange}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    lessonOptions={isPositionTab ? lessonOptions : undefined}
    lessonKey={lessonKey}
    onLessonChange={setLessonKey}
    sourceOptions={isPositionTab ? sourceOptions : undefined}
    source={source}
    onSourceChange={setSource}
    query={query}
    onQueryChange={setQuery}
    shownCount={isPositionTab ? filteredPosition.length : filteredPos.length}
    totalCount={isPositionTab ? data.positionChoices.length : data.posChoices.length}
    onResetFilters={() => {
     setLessonKey("all");
     setSource("all");
     setQuery("");
    }}
    onStartPractice={() => {
     if (isPositionTab) startPositionSession(filteredPosition);
     else startPosSession(filteredPos);
    }}
   />

   {isQuickReview ? null : isPositionTab ? (
    <ExamSavedAnswersStrip
     results={results}
     items={filteredPosition}
     onContinue={startPositionSession}
     onRedo={startPositionSession}
    />
   ) : (
    <ExamSavedAnswersStrip
     results={results}
     items={filteredPos}
     onContinue={startPosSession}
     onRedo={startPosSession}
    />
   )}

   {isPositionTab ? (
    filteredPosition.length === 0 ? (
     <ExamEmptyResult />
    ) : (
     <div className="grid min-w-0 gap-3">
      {filteredPosition.map((item, idx) => (
       <PositionChoiceCard
        key={item.id}
        item={item}
        index={idx}
        selected={selectedAnswers[item.id]}
        previousAnswer={isQuickReview ? undefined : shownAnswers.get(item.id)}
        isQuickReview={isQuickReview}
        showExplanations={showExplanations}
        onSelect={handleSelectPosition}
       />
      ))}
     </div>
    )
   ) : filteredPos.length === 0 ? (
    <ExamEmptyResult />
   ) : (
    <div className="grid min-w-0 gap-3">
     {filteredPos.map((item, idx) => (
      <PosChoiceCard
       key={item.id}
       item={item}
       index={idx}
       selected={selectedAnswers[item.id]}
       previousAnswer={isQuickReview ? undefined : shownAnswers.get(item.id)}
       isQuickReview={isQuickReview}
       showExplanations={showExplanations}
       onSelect={handleSelectPos}
      />
     ))}
    </div>
   )}
  </div>
 );
}
