"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { summarizeDictationDiff } from "@/features/hanzihome/practice/dictation-comparison";

import { DictationReplacementKind, type AnnotatedDictationToken } from "./lesson-dictation-model";

/**
 * A checked sentence: the answer laid over the target character by character.
 * A wrong character shows the expected reading above it, a missed character is
 * underlined and an extra one struck through.
 */
export function LessonDictationDiffResult({
 tokens,
 score,
 keyPrefix,
}: {
 tokens: readonly AnnotatedDictationToken[];
 score: number;
 keyPrefix: string;
}) {
 const t = useTranslations("Dictation.lesson");
 const summary = summarizeDictationDiff([...tokens]);
 const soundSlip = tokens.find(
  (token) =>
   token.kind === "replace" &&
   (token.replacementKind === DictationReplacementKind.Homophone ||
    token.replacementKind === DictationReplacementKind.Tone),
 );

 return (
  <div className="grid min-w-0 gap-3 rounded-xl border border-border-default bg-bg-subtle px-4 py-3">
   <div className="flex flex-wrap items-center gap-2">
    <Typography
     as="span"
     variant="sectionTitle"
     tone={score === 100 ? "success" : score >= 70 ? "warning" : "danger"}
     className="tabular-nums"
    >
     {`${score}%`}
    </Typography>
    {score === 100 ? (
     <Badge variant="success" casing="natural">
      {t("perfect")}
     </Badge>
    ) : null}
    {summary.replaced + summary.transposed > 0 ? (
     <Badge variant="danger" casing="natural">
      {t("replaced", { count: summary.replaced + summary.transposed })}
     </Badge>
    ) : null}
    {summary.missing > 0 ? (
     <Badge variant="info" casing="natural">
      {t("missing", { count: summary.missing })}
     </Badge>
    ) : null}
    {summary.extra > 0 ? (
     <Badge variant="warning" casing="natural">
      {t("extra", { count: summary.extra })}
     </Badge>
    ) : null}
   </div>

   <HanziText as="div" size="card" leading="learner" wrapping="breakWords">
    {tokens.map((token, index) => {
     const key = `${keyPrefix}:${index}:${token.kind}:${token.value}`;
     if (token.kind === "match") {
      return (
       <span key={key} className="text-success-text">
        {token.value}
       </span>
      );
     }
     if (token.kind === "missing") {
      return (
       <span
        key={key}
        className="text-info-text underline decoration-dashed decoration-2 underline-offset-8"
       >
        {token.expected}
       </span>
      );
     }
     if (token.kind === "extra") {
      return (
       <span key={key} className="text-warning-text line-through opacity-75">
        {token.value}
       </span>
      );
     }
     return (
      <ruby key={key} className="text-danger-text underline decoration-wavy underline-offset-8">
       {token.value}
       <rt className="font-pinyin text-xs font-semibold text-danger-text no-underline">
        {token.kind === "replace" ? token.expectedPinyin : token.expected}
       </rt>
      </ruby>
     );
    })}
   </HanziText>

   <div className="grid gap-1">
    {soundSlip && soundSlip.kind === "replace" ? (
     <Typography variant="bodySmall" tone="secondary">
      {soundSlip.replacementKind === DictationReplacementKind.Homophone
       ? t("homophoneNote", {
          actual: soundSlip.value,
          expected: soundSlip.expected ?? "",
          pinyin: soundSlip.expectedPinyin,
         })
       : t("toneNote", {
          actual: soundSlip.value,
          expected: soundSlip.expected ?? "",
          pinyin: soundSlip.expectedPinyin,
         })}
     </Typography>
    ) : null}
    {summary.missing > 0 ? (
     <Typography variant="caption" tone="muted">
      {t("missingNote")}
     </Typography>
    ) : null}
    {summary.extra > 0 ? (
     <Typography variant="caption" tone="muted">
      {t("extraNote")}
     </Typography>
    ) : null}
   </div>
  </div>
 );
}
