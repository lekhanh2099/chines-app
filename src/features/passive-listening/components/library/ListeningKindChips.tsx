"use client";

import { Bookmark, Check, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";

import type { countTrackKinds } from "../../model/listening-lists";
import type { ListeningTrackKind } from "../../model/listening-track.schemas";

/** One kind of recording at a time, only the marked lessons, and the exercises of the books as well. */
export function ListeningKindChips({
 kinds,
 activeKind,
 onKindChange,
 marked,
 exercises,
}: {
 kinds: ReturnType<typeof countTrackKinds>;
 activeKind?: ListeningTrackKind;
 onKindChange: (kind?: ListeningTrackKind) => void;
 /** Missing for a list without marked lessons, and for the list that has nothing else. */
 marked?: { count: number; isOnly: boolean; setOnly: (isOnly: boolean) => void };
 /** Missing for a list without exercises to offer. */
 exercises?: { isIncluded: boolean; setIncluded: (isIncluded: boolean) => void };
}) {
 const t = useTranslations("PassiveListening");
 if (kinds.length < 2 && !marked && !exercises) return null;

 const total = kinds.reduce((sum, { count }) => sum + count, 0);
 const choices = [
  { key: "all", kind: undefined, label: t("list.allKinds"), count: total },
  ...kinds.map(({ kind, count }) => ({ key: kind, kind, label: t(`kinds.${kind}`), count })),
 ];

 return (
  // One row that scrolls sideways on a phone, so the recordings stay on the first screen.
  <Typography
   as="div"
   variant="label"
   weight="semibold"
   className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto px-3 pb-2 sm:flex-wrap sm:overflow-visible sm:px-4 sm:pb-2.5 lg:px-6"
  >
   {kinds.length > 1 ? (
    // The chips wrap together with the one behind them, so a narrow window needs two rows at most.
    <div role="group" aria-label={t("list.filterAria")} className="contents">
     {choices.map(({ key, kind, label, count }) => (
      <Chip
       key={key}
       size="lg"
       className="min-h-9"
       variant={kind === activeKind ? "accent" : "default"}
       pressed={kind === activeKind}
       onClick={() => onKindChange(kind)}
      >
       {label}
       <span className="font-medium tabular-nums">{count}</span>
      </Chip>
     ))}
    </div>
   ) : null}
   {marked ? (
    <Chip
     size="lg"
     variant={marked.isOnly ? "accent" : "default"}
     pressed={marked.isOnly}
     className="min-h-9"
     onClick={() => marked.setOnly(!marked.isOnly)}
    >
     <Bookmark aria-hidden="true" className={marked.isOnly ? "fill-current" : undefined} />
     {t("list.markedOnly")}
     <span className="font-medium tabular-nums">{marked.count}</span>
    </Chip>
   ) : null}
   {exercises ? (
    <Chip
     size="lg"
     variant={exercises.isIncluded ? "accent" : "default"}
     pressed={exercises.isIncluded}
     className="min-h-9 sm:ml-auto"
     onClick={(event) => {
      const row = event.currentTarget.parentElement;
      exercises.setIncluded(!exercises.isIncluded);
      // The chip of the exercises comes in front of this one and would push it off a phone screen.
      requestAnimationFrame(() => row?.scrollTo({ left: row.scrollWidth }));
     }}
    >
     {exercises.isIncluded ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
     {t("list.withExercises")}
    </Chip>
   ) : null}
  </Typography>
 );
}
