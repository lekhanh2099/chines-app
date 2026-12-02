"use client";

import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import type { ExamSourceTag } from "../model/exam-hub.schema";

export function ExamSourceLabel({ source }: { source: ExamSourceTag }) {
 const t = useTranslations("ExamHub");
 return (
  <Typography as="span" variant="caption" tone="muted" weight="medium">
   {t(`sources.${source}`)}
  </Typography>
 );
}

export function ExamEmptyResult() {
 const t = useTranslations("ExamHub");
 return (
  <Card variant="subtle" padding="lg" className="grid min-w-0 justify-items-center gap-1.5">
   <Typography as="h3" variant="cardTitle" align="center">
    {t("empty.title")}
   </Typography>
   <Typography as="p" variant="bodySmall" tone="muted" align="center">
    {t("empty.description")}
   </Typography>
  </Card>
 );
}
