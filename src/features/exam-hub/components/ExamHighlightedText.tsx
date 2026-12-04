"use client";

import { Fragment } from "react";
import { z } from "zod";

import { Typography } from "@/components/ui/display/typography";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { useOptionalMandarinTtsControls } from "@/features/speech/MandarinTtsProvider";
import type { ChoiceLetter } from "../model/exam-hub.schema";
import { stripInlineExamTags } from "../model/exam-hub-data";

const HighlightToneSchema = z.enum(["keyword", "target-red"]);
type HighlightTone = z.infer<typeof HighlightToneSchema>;

const TOKEN_REGEX = /(<red>[\s\S]*?<\/red>|<kw>[\s\S]*?<\/kw>|<err>[\s\S]*?<\/err>|\n)/g;

function escapeRegex(value: string): string {
 return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderTaggedParts(text: string, renderText: (value: string) => React.ReactNode) {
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
     {renderText(part.slice(5, -6))}
    </span>
   );
  }
  if (part.startsWith("<kw>") && part.endsWith("</kw>")) {
   return (
    <span
     key={key}
     className="rounded-md bg-success-subtle/45 px-1.5 py-0.5 font-semibold text-success-text"
    >
     {renderText(part.slice(4, -5))}
    </span>
   );
  }
  if (part.startsWith("<err>") && part.endsWith("</err>")) {
   return (
    <span
     key={key}
     className="rounded-md bg-danger-subtle/45 px-1.5 py-0.5 font-medium text-danger-text line-through"
    >
     {renderText(part.slice(5, -6))}
    </span>
   );
  }
  return <Fragment key={key}>{renderText(part)}</Fragment>;
 });
}

export function ExamHighlightedText({
 text,
 hanzi = false,
 focus = false,
}: {
 text: string;
 hanzi?: boolean;
 focus?: boolean;
}) {
 const tts = useOptionalMandarinTtsControls();
 const onSpeak = tts ? () => tts.speakSequence([stripInlineExamTags(text)]) : undefined;
 const content = renderTaggedParts(text, (value) =>
  hanzi ? <ContextualHanzi text={value} onSpeak={onSpeak} /> : value,
 );
 if (hanzi) {
  return (
   <span
    lang="zh-CN"
    className={
     focus
      ? "block font-hanzi text-2xl font-normal leading-10 text-text-primary"
      : "block font-hanzi text-xl font-normal leading-9 text-text-primary"
    }
   >
    {content}
   </span>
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
 focus = false,
}: {
 text: string;
 terms: readonly string[];
 tone?: HighlightTone;
 hanzi?: boolean;
 focus?: boolean;
}) {
 const uniqueTerms = Array.from(new Set(terms.filter((term) => term.trim().length > 0))).sort(
  (a, b) => b.length - a.length,
 );

 const highlightClass =
  tone === HighlightToneSchema.enum["target-red"]
   ? "rounded-md bg-danger-subtle/45 px-1.5 py-0.5 font-semibold text-danger-text"
   : "rounded-md bg-success-subtle/45 px-1.5 py-0.5 font-semibold text-success-text";

 const tts = useOptionalMandarinTtsControls();
 const onSpeak = tts ? () => tts.speakSequence([text]) : undefined;
 const renderText = (value: string) =>
  hanzi ? <ContextualHanzi text={value} onSpeak={onSpeak} /> : value;
 const content =
  uniqueTerms.length === 0
   ? renderText(text)
   : text
      .split(new RegExp(`(${uniqueTerms.map(escapeRegex).join("|")})`, "g"))
      .map((part, index) => {
       if (part.length === 0) {
        return null;
       }
       const isMatch = uniqueTerms.includes(part);
       if (!isMatch) {
        return <Fragment key={`${index}-${part.slice(0, 8)}`}>{renderText(part)}</Fragment>;
       }
       return (
        <span key={`${index}-${part}`} className={highlightClass}>
         {renderText(part)}
        </span>
       );
      });

 if (hanzi) {
  return (
   <span
    lang="zh-CN"
    className={
     focus
      ? "block font-hanzi text-2xl font-normal leading-10 text-text-primary"
      : "block font-hanzi text-xl font-normal leading-9 text-text-primary"
    }
   >
    {content}
   </span>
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
 focus = false,
}: {
 sentence: string;
 revealedAnswer?: ChoiceLetter;
 selectedAnswer?: ChoiceLetter;
 focus?: boolean;
}) {
 const parts = sentence.split(POSITION_MARKER_REGEX);
 return (
  <span
   lang="zh-CN"
   className={
    focus
     ? "block font-hanzi text-2xl font-normal leading-10 text-text-primary"
     : "block font-hanzi text-xl font-normal leading-9 text-text-primary"
   }
  >
   {parts.map((part, index) => {
    if (part.length === 0) {
     return null;
    }
    if (part === "A" || part === "B" || part === "C" || part === "D") {
     const isCorrectMarker = revealedAnswer === part;
     const isWrongSelected =
      selectedAnswer === part && revealedAnswer !== undefined && revealedAnswer !== part;
     const markerClass = isCorrectMarker
      ? "inline-flex items-center justify-center rounded-md border border-success/35 bg-success-subtle/50 px-2 py-0.5 font-sans text-sm font-bold text-success-text"
      : isWrongSelected
        ? "inline-flex items-center justify-center rounded-md border border-danger/35 bg-danger-subtle/50 px-2 py-0.5 font-sans text-sm font-bold text-danger-text"
        : "inline-flex items-center justify-center rounded-md border border-border-default bg-bg-subtle px-2 py-0.5 font-sans text-sm font-bold text-text-secondary";
     return (
      <span key={`${index}-${part}`} className={markerClass}>
       {part}
      </span>
     );
    }
    return <Fragment key={`${index}-${part.slice(0, 8)}`}>{part}</Fragment>;
   })}
  </span>
 );
}
