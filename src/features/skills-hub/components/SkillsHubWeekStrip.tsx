"use client";

import { useSyncExternalStore } from "react";
import { useFormatter, useNow, useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { usePracticeLedger } from "@/features/youtube-shadowing/hooks/usePracticeLedger";
import { resolvePracticeWeek } from "@/features/youtube-shadowing/model/practice-review";

const NOW_UPDATE_INTERVAL_MS = 60_000;

function subscribeNever() {
 return () => undefined;
}

/** Monday to Sunday of this week, with a filled dot on each day the learner rated a sentence. */
export function SkillsHubWeekStrip() {
 const t = useTranslations("SkillsHub.week");
 const format = useFormatter();
 const now = useNow({ updateInterval: NOW_UPDATE_INTERVAL_MS });
 const { ledger } = usePracticeLedger();
 // The week depends on the learner's own time zone, which the server does not know.
 const isClient = useSyncExternalStore(
  subscribeNever,
  () => true,
  () => false,
 );
 if (!isClient) return null;

 const week = resolvePracticeWeek(ledger.practiceDates, now);
 // The formatter names days in the time zone of the server, the day before for a learner east of it.
 const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
 const practisedCount = week.filter((day) => day.practised).length;

 return (
  <div className="flex min-w-0 items-center gap-3">
   <Typography as="p" variant="overline" tone="muted">
    {t("title")}
   </Typography>
   <ol aria-label={t("summary", { count: practisedCount })} className="flex min-w-0 gap-2">
    {week.map((day) => (
     <li key={day.dateKey} className="grid justify-items-center gap-1">
      <Typography
       as="span"
       variant="caption"
       tone={day.isToday ? "default" : "muted"}
       weight={day.isToday ? "semibold" : "normal"}
       aria-hidden="true"
      >
       {format.dateTime(day.date, { weekday: "narrow", timeZone })}
      </Typography>
      <span
       aria-hidden="true"
       className={
        day.practised
         ? "size-2.5 rounded-full bg-success"
         : "size-2.5 rounded-full border border-border-default"
       }
      />
      <span className="sr-only">
       {format.dateTime(day.date, { weekday: "long", timeZone })}:{" "}
       {day.practised ? t("practised") : t("notPractised")}
      </span>
     </li>
    ))}
   </ol>
   <Typography as="p" variant="cardTitle" className="tabular-nums" aria-hidden="true">
    {practisedCount}
   </Typography>
  </div>
 );
}
