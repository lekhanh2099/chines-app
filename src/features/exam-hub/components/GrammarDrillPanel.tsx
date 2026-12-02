"use client";

import { useMemo, useState } from "react";
import { MapPin, Tags } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Card } from "@/components/ui/layout/card";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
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
import { ExamPositionSentence, ExamTermHighlightText } from "./ExamHighlightedText";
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

function PositionChoiceCard({
 item,
 index,
 selected,
 isQuickReview,
 showExplanations,
 onSelect,
}: {
 item: PositionChoiceItem;
 index: number;
 selected?: ChoiceLetter;
 isQuickReview: boolean;
 showExplanations: boolean;
 onSelect: (id: string, letter: ChoiceLetter) => void;
}) {
 const t = useTranslations("ExamHub");
 const isRevealed = isQuickReview || selected !== undefined;
 const isCorrect = selected === item.answer;

 return (
  <Card variant="default" padding="md" className="grid min-w-0 gap-2.5">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {item.lessonLabel} · {index + 1}
     </Typography>
     <Typography as="span" variant="caption" tone="muted">
      ·
     </Typography>
     <ExamSourceLabel source={item.source} />
     <Badge variant="default" size="sm" casing="natural">
      {t("grammarDrills.targetWordLabel")}:{" "}
      <span className="font-hanzi font-semibold text-danger-text">{item.word}</span>
     </Badge>
    </div>

    <div className="flex items-center gap-1.5">
     {isRevealed ? <MandarinSpeakButton text={item.completedSentence} /> : null}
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

   <div className="min-w-0 rounded-lg border border-border-default bg-surface-muted/40 p-3">
    <ExamPositionSentence
     sentence={item.sentence}
     revealedAnswer={isRevealed ? item.answer : undefined}
     selectedAnswer={selected}
    />
   </div>

   {!isQuickReview ? (
    <div className="flex flex-wrap items-center gap-1.5">
     {CHOICE_LETTERS.map((letter) => {
      const isPicked = selected === letter;
      const isRightOption = isRevealed && letter === item.answer;
      const variant = isRightOption ? "active" : isPicked ? "destructive" : "outline";
      return (
       <Button
        key={`${item.id}-${letter}`}
        type="button"
        variant={variant}
        size="compact"
        aria-label={t("grammarDrills.chooseOptionAria", { letter })}
        aria-pressed={isPicked}
        onClick={() => onSelect(item.id, letter)}
       >
        <span>{letter}</span>
       </Button>
      );
     })}
    </div>
   ) : null}

   {isRevealed ? (
    <div className="grid min-w-0 gap-2">
     <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/60 p-3">
      <Typography as="div" variant="caption" tone="success" weight="semibold">
       {t("grammarDrills.completedSentenceLabel")}
      </Typography>
      <ExamTermHighlightText text={item.completedSentence} terms={[item.word]} hanzi />
     </div>

     <Typography as="p" variant="bodySmall" tone="secondary">
      {item.viMeaning}
     </Typography>

     {showExplanations ? (
      <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/40 p-3">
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
 isQuickReview,
 showExplanations,
 onSelect,
}: {
 item: PosChoiceItem;
 index: number;
 selected?: ChoiceLetter;
 isQuickReview: boolean;
 showExplanations: boolean;
 onSelect: (id: string, letter: ChoiceLetter) => void;
}) {
 const t = useTranslations("ExamHub");
 const isRevealed = isQuickReview || selected !== undefined;
 const isCorrect = selected === item.answer;

 return (
  <Card variant="default" padding="md" className="grid min-w-0 gap-2.5">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {t("sources.review-1-6")} · {index + 1}
     </Typography>
     <Badge variant="default" size="sm" casing="natural">
      {t("grammarDrills.posTargetLabel")}:{" "}
      <span className="font-hanzi font-semibold text-danger-text">{item.targetWord}</span>
     </Badge>
    </div>

    <div className="flex items-center gap-1.5">
     <MandarinSpeakButton text={item.sentence} />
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

   <div className="min-w-0 rounded-lg border border-border-default bg-surface-muted/40 p-3">
    <ExamTermHighlightText text={item.sentence} terms={[item.targetWord]} tone="target-red" hanzi />
   </div>

   <div className="grid min-w-0 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
    {item.options.map((opt) => {
     const isPicked = selected === opt.letter;
     const isRightOption = isRevealed && opt.letter === item.answer;
     const variant = isRightOption ? "active" : isPicked ? "destructive" : "outline";

     return (
      <Button
       key={`${item.id}-${opt.letter}`}
       type="button"
       variant={variant}
       size="compact"
       disabled={isQuickReview}
       aria-label={t("grammarDrills.chooseOptionAria", { letter: opt.letter })}
       aria-pressed={isPicked}
       onClick={() => onSelect(item.id, opt.letter)}
      >
       <span>
        {opt.letter}. {opt.label}
       </span>
      </Button>
     );
    })}
   </div>

   {isRevealed ? (
    <div className="grid min-w-0 gap-2">
     <Typography as="p" variant="bodySmall" tone="secondary">
      {item.viMeaning}
     </Typography>

     {showExplanations ? (
      <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/40 p-3">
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
 const [selectedAnswers, setSelectedAnswers] = useState<Record<string, ChoiceLetter>>({});

 const isQuickReview = mode === ExamStudyModeSchema.enum["quick-review"];
 const isPositionTab = subTab === GrammarDrillSubTabSchema.enum.position;

 const lessonOptions = useMemo<IOption[]>(() => {
  const seen = new Map<string, string>();
  for (const item of data.positionChoices) {
   if (!seen.has(item.lessonKey)) {
    seen.set(item.lessonKey, item.lessonLabel);
   }
  }
  return [
   { value: "all", label: t("filters.lessonAll") },
   ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
  ];
 }, [data.positionChoices, t]);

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

 const scoreStats = useMemo(() => {
  let answered = 0;
  let correct = 0;
  const list = isPositionTab ? data.positionChoices : data.posChoices;
  for (const item of list) {
   const chosen = selectedAnswers[item.id];
   if (chosen !== undefined) {
    answered += 1;
    if (chosen === item.answer) {
     correct += 1;
    }
   }
  }
  return { answered, correct };
 }, [data.posChoices, data.positionChoices, isPositionTab, selectedAnswers]);

 const handleSelect = (id: string, letter: ChoiceLetter) => {
  setSelectedAnswers((prev) => ({ ...prev, [id]: letter }));
 };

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

    {!isQuickReview && scoreStats.answered > 0 ? (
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
   />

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
        isQuickReview={isQuickReview}
        showExplanations={showExplanations}
        onSelect={handleSelect}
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
       isQuickReview={isQuickReview}
       showExplanations={showExplanations}
       onSelect={handleSelect}
      />
     ))}
    </div>
   )}
  </div>
 );
}
