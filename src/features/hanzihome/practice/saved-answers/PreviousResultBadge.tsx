"use client";

import { useFormatter, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/display/badge";
import { savedScorePercent, type SavedAnswer } from "./saved-answers";

/** Marks an item with its last saved result. */
export function PreviousResultBadge({
 score,
 answeredAt,
 usesReviewWording = false,
 usesPercent = false,
}: {
 score: SavedAnswer<string>["score"];
 answeredAt: string;
 /** Says "to look at again" instead of "wrong", as exam practice does. */
 usesReviewWording?: boolean;
 /** Says how much was right, for longer answers that are seldom all right or all wrong. */
 usesPercent?: boolean;
}) {
 const t = useTranslations("SavedAnswers");
 const format = useFormatter();
 const date = format.dateTime(new Date(answeredAt), { day: "numeric", month: "numeric" });
 const percent = usesPercent ? savedScorePercent({ score }) : null;
 const isCorrect = score === 1;
 const wrongResult = usesReviewWording ? "needsReview" : "incorrect";
 const result = score === null ? "done" : isCorrect ? "correct" : wrongResult;

 return (
  <Badge
   variant={score === null ? "default" : isCorrect ? "success" : "warning"}
   size="lg"
   casing="natural"
  >
   {percent === null
    ? t("previousResult", { date, result })
    : t("previousScore", { date, percent })}
  </Badge>
 );
}
