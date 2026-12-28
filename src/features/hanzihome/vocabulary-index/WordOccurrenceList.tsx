"use client";

import { useTranslations } from "next-intl";

import { Spinner } from "@/components/ui/feedback/spinner";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziAwareText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import { useLearnerWord } from "./useLearnerWords";

/** The meaning a word carries in each lesson, textbook or note, grouped by reading. */
export function WordOccurrenceList({
 hanzi,
 enabled,
 limit,
}: {
 hanzi: string;
 enabled: boolean;
 /** Most occurrences to show per reading. */
 limit: number;
}) {
 const t = useTranslations("Inspector.store");
 const { readings, isPending, isError } = useLearnerWord(hanzi, enabled);

 if (isError) {
  return (
   <Typography as="p" variant="bodySmall" tone="danger">
    {t("reuseLoadError")}
   </Typography>
  );
 }
 if (isPending) return <Spinner />;

 return readings.map(({ entry }) => (
  <div key={entry.id} className="grid gap-2">
   {readings.length > 1 && entry.pinyin ? (
    <PinyinText tone="accent" weight="bold">
     {entry.pinyin}
    </PinyinText>
   ) : null}
   {entry.occurrences.slice(0, limit).map((occurrence) => (
    <div key={occurrence.id} className="grid gap-0.5">
     <Typography as="span" variant="bodySmall" tone="success">
      {occurrence.source.label}
     </Typography>
     <HanziAwareText text={occurrence.meaning} variant="bodySmall" tone="default" />
    </div>
   ))}
  </div>
 ));
}
