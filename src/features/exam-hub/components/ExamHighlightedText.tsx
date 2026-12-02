"use client";

import { Fragment } from "react";
import { z } from "zod";

import { LearnerHanziText } from "@/components/patterns/learner-text";
import { Typography } from "@/components/ui/display/typography";
import type { ChoiceLetter } from "../model/exam-hub.schema";

const HighlightToneSchema = z.enum(["keyword", "target-red"]);
type HighlightTone = z.infer<typeof HighlightToneSchema>;

const TOKEN_REGEX = /(<red>[\s\S]*?<\/red>|<kw>[\s\S]*?<\/kw>|<err>[\s\S]*?<\/err>|\n)/g;

function escapeRegex(value: string): string {
 return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderTaggedParts(text: string) {
 const parts = text.split(TOKEN_REGEX);
 return parts.map((part, index) => {
  if (part.length === 0) {
   return null;
  }
  const key = `${index}-${part.slice(0, 12)}`;
  if (part === "\n") {
   return <br key={key} />;
  }
  if (part.startsWith("<red>") && part.endsWith("</red>")) {
   return (
    <span key={key} className="font-semibold text-danger-text">
     {part.slice(5, -6)}
    </span>
   );
  }
  if (part.startsWith("<kw>") && part.endsWith("</kw>")) {
   return (
    <span
     key={key}
     className="rounded-md bg-success-subtle/45 px-1 py-0.5 font-semibold text-success-text"
    >
     {part.slice(4, -5)}
    </span>
   );
  }
  if (part.startsWith("<err>") && part.endsWith("</err>")) {
   return (
    <span
     key={key}
     className="rounded-md bg-danger-subtle/45 px-1 py-0.5 font-medium text-danger-text line-through"
    >
     {part.slice(5, -6)}
    </span>
   );
  }
  return <Fragment key={key}>{part}</Fragment>;
 });
}

export function ExamHighlightedText({ text, hanzi = false }: { text: string; hanzi?: boolean }) {
 const content = renderTaggedParts(text);
 if (hanzi) {
  return (
   <LearnerHanziText as="span" variant="body" weight="normal" leading="spacious">
    {content}
   </LearnerHanziText>
  );
 }
 return (
  <Typography as="span" variant="body" tone="default" weight="normal" leading="relaxed">
   {content}
  </Typography>
 );
}

export function ExamTermHighlightText({
 text,
 terms,
 tone = HighlightToneSchema.enum.keyword,
 hanzi = true,
}: {
 text: string;
 terms: readonly string[];
 tone?: HighlightTone;
 hanzi?: boolean;
}) {
 const uniqueTerms = Array.from(new Set(terms.filter((term) => term.trim().length > 0))).sort(
  (a, b) => b.length - a.length,
 );

 const highlightClass =
  tone === HighlightToneSchema.enum["target-red"]
   ? "rounded-md bg-danger-subtle/45 px-1 py-0.5 font-semibold text-danger-text"
   : "rounded-md bg-success-subtle/45 px-1 py-0.5 font-semibold text-success-text";

 const content =
  uniqueTerms.length === 0
   ? text
   : text
      .split(new RegExp(`(${uniqueTerms.map(escapeRegex).join("|")})`, "g"))
      .map((part, index) => {
       if (part.length === 0) {
        return null;
       }
       const isMatch = uniqueTerms.includes(part);
       if (!isMatch) {
        return <Fragment key={`${index}-${part.slice(0, 8)}`}>{part}</Fragment>;
       }
       return (
        <span key={`${index}-${part}`} className={highlightClass}>
         {part}
        </span>
       );
      });

 if (hanzi) {
  return (
   <LearnerHanziText as="span" variant="body" weight="normal" leading="spacious">
    {content}
   </LearnerHanziText>
  );
 }

 return (
  <Typography as="span" variant="body" tone="default" weight="normal" leading="relaxed">
   {content}
  </Typography>
 );
}

const POSITION_MARKER_REGEX = /([ABCD])/g;

export function ExamPositionSentence({
 sentence,
 revealedAnswer,
 selectedAnswer,
}: {
 sentence: string;
 revealedAnswer?: ChoiceLetter;
 selectedAnswer?: ChoiceLetter;
}) {
 const parts = sentence.split(POSITION_MARKER_REGEX);
 return (
  <LearnerHanziText as="span" variant="body" weight="normal" leading="spacious">
   {parts.map((part, index) => {
    if (part.length === 0) {
     return null;
    }
    if (part === "A" || part === "B" || part === "C" || part === "D") {
     const isCorrectMarker = revealedAnswer === part;
     const isWrongSelected =
      selectedAnswer === part && revealedAnswer !== undefined && revealedAnswer !== part;
     const markerClass = isCorrectMarker
      ? "inline-flex items-center justify-center rounded-md border border-success/35 bg-success-subtle/50 px-1.5 py-0.5 text-xs font-bold text-success-text"
      : isWrongSelected
        ? "inline-flex items-center justify-center rounded-md border border-danger/35 bg-danger-subtle/50 px-1.5 py-0.5 text-xs font-bold text-danger-text"
        : "inline-flex items-center justify-center rounded-md border border-border-default bg-bg-subtle px-1.5 py-0.5 text-xs font-bold text-text-secondary";
     return (
      <span key={`${index}-${part}`} className={markerClass}>
       {part}
      </span>
     );
    }
    return <Fragment key={`${index}-${part.slice(0, 8)}`}>{part}</Fragment>;
   })}
  </LearnerHanziText>
 );
}
