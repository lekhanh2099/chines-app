"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { SidePanelCount } from "@/components/layout/workspace/side-panel";
import { Typography } from "@/components/ui/display/typography";
import { Checkbox } from "@/components/ui/forms/checkbox";
import { Input } from "@/components/ui/forms/input";
import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectLabel,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { HanziInlineText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { cn } from "@/lib/utils";

import {
 listeningBookKindSchema,
 listeningTrackKindSchema,
 type ListeningBook,
} from "../../model/listening-track.schemas";
import { formatTrackTime } from "./listening-time";

/** Every recording. Words are chosen book by book, so that "Chọn tất cả" does not take 138 lessons. */
const ALL_BOOKS = "all";
/** The recordings and the words of the lessons that the learner marked. */
const MARKED_LESSONS = "marked";

/** 36px in the panel, 44px in the phone sheet, like the shared panel rows. */
const touchHeightClassName = "in-data-[slot=side-panel-sheet]:min-h-11";
const checkRowClassName = cn(
 "flex min-h-9 min-w-0 shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-2 transition-colors hover:bg-surface-raised/70",
 touchHeightClassName,
);

/**
 * The same checklist as "Chọn bài" of the vocabulary hub: textbook, search, "Chọn tất cả" and one
 * checkbox per recording. A tick is stored at once.
 */
export function ListeningTrackChecklist({
 books,
 selectedIds,
 includeExercises,
 markedIds,
 onCheckedChange,
}: {
 books: readonly ListeningBook[];
 selectedIds: ReadonlySet<string>;
 includeExercises: boolean;
 markedIds?: ReadonlySet<string>;
 onCheckedChange: (trackIds: readonly string[], checked: boolean) => void;
}) {
 const t = useTranslations("PassiveListening");
 const [bookId, setBookId] = useState(ALL_BOOKS);
 const [query, setQuery] = useState("");
 // An exercise that was picked earlier can be taken out while exercises are off. Its row stays until
 // the checklist closes, so that the tick can come back.
 const [idsAtStart] = useState(selectedIds);

 const recordingBooks = books.filter((book) => book.kind === listeningBookKindSchema.enum.book);
 const vocabBooks = books.filter((book) => book.kind === listeningBookKindSchema.enum.vocab);
 const isMarkedOnly = bookId === MARKED_LESSONS;
 const chosenBooks = isMarkedOnly
  ? books
  : bookId === ALL_BOOKS
    ? recordingBooks
    : books.filter((book) => book.id === bookId);
 const normalizedQuery = query.trim().toLocaleLowerCase("vi");
 const visibleBooks = chosenBooks
  .map((book) => ({
   ...book,
   tracks: book.tracks.filter(
    (track) =>
     (!isMarkedOnly || markedIds?.has(track.id)) &&
     (includeExercises ||
      track.kind !== listeningTrackKindSchema.enum.exercise ||
      idsAtStart.has(track.id)) &&
     `${t("track.lesson", { number: track.lessonNumber })} ${track.title}`
      .toLocaleLowerCase("vi")
      .includes(normalizedQuery),
   ),
  }))
  .filter((book) => book.tracks.length > 0);
 const visibleIds = visibleBooks.flatMap((book) => book.tracks.map((track) => track.id));
 const isEverythingChecked = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

 return (
  <Typography
   as="div"
   variant="bodySmall"
   weight="normal"
   className="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
  >
   <Select value={bookId} onValueChange={setBookId}>
    <SelectTrigger
     aria-label={t("picker.bookSelect")}
     size="sm"
     className={cn("w-full min-w-0 shrink-0", touchHeightClassName)}
    >
     <SelectValue />
    </SelectTrigger>
    <SelectContent align="start">
     <SelectGroup>
      <SelectItem value={ALL_BOOKS}>{t("picker.allBooks")}</SelectItem>
      {markedIds?.size ? <SelectItem value={MARKED_LESSONS}>{t("panel.marked")}</SelectItem> : null}
      {recordingBooks.map((book) => (
       <SelectItem key={book.id} value={book.id}>
        {book.title}
       </SelectItem>
      ))}
     </SelectGroup>
     <SelectGroup>
      <SelectLabel>{t("panel.vocab")}</SelectLabel>
      {vocabBooks.map((book) => (
       <SelectItem key={book.id} value={book.id}>
        {book.title}
       </SelectItem>
      ))}
     </SelectGroup>
    </SelectContent>
   </Select>

   <label className="relative flex min-w-0 shrink-0">
    <span className="sr-only">{t("picker.search")}</span>
    <Input
     type="search"
     density="compact"
     adornment="start"
     value={query}
     onChange={(event) => setQuery(event.target.value)}
     placeholder={t("picker.search")}
     autoComplete="off"
     className={cn("flex-1", touchHeightClassName)}
    />
    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
   </label>

   {visibleIds.length > 0 ? (
    <label className={checkRowClassName}>
     <Checkbox
      checked={isEverythingChecked}
      onCheckedChange={(checked) => onCheckedChange(visibleIds, checked === true)}
     />
     <Typography as="span" variant="bodySmall" className="flex-1">
      {t("picker.selectAll")}
     </Typography>
     <SidePanelCount>{t("panel.trackCount", { count: visibleIds.length })}</SidePanelCount>
    </label>
   ) : (
    <Typography as="p" variant="bodySmall" tone="muted" className="px-2">
     {t("picker.noMatch")}
    </Typography>
   )}

   <div
    role="group"
    aria-label={t("picker.listAria")}
    className="grid min-h-0 min-w-0 flex-1 content-start gap-2 overflow-y-auto overscroll-contain scrollbar-soft"
   >
    {visibleBooks.map((book, index) => (
     <div
      key={book.id}
      className={cn("grid min-w-0 gap-0.5", index > 0 && "border-t border-border-subtle pt-2")}
     >
      {visibleBooks.length > 1 ? (
       <Typography as="p" variant="bodySmall" tone="muted" className="px-2">
        {book.title}
       </Typography>
      ) : null}
      {book.tracks.map((track) => {
       const isChecked = selectedIds.has(track.id);
       return (
        <label
         key={track.id}
         title={track.title}
         className={cn(checkRowClassName, isChecked ? "text-text-primary" : "text-text-secondary")}
        >
         <Checkbox
          checked={isChecked}
          onCheckedChange={(checked) => onCheckedChange([track.id], checked === true)}
         />
         <span className="min-w-0 flex-1 truncate">
          {t("track.lesson", { number: track.lessonNumber })}
          {" · "}
          <HanziInlineText text={track.title} />
         </span>
         <SidePanelCount>
          {track.wordCount === undefined
           ? formatTrackTime(track.durationSec)
           : t("track.words", { count: track.wordCount })}
         </SidePanelCount>
        </label>
       );
      })}
     </div>
    ))}
   </div>
  </Typography>
 );
}
