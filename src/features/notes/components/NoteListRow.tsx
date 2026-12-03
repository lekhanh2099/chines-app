"use client";

import { BookOpen, FileText, NotebookPen, Zap } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { usePrefetchNote } from "@/features/notes/hooks/useNotesList";
import { getNoteFolderBreadcrumb } from "@/features/notes/note-library-utils";
import { Link } from "@/i18n/navigation";
import type { NoteFolder, NoteListItem } from "@/services/notes/notes.service";

import { NoteItemActions } from "./NoteItemActions";
import type { LessonLookup } from "./noteContext";
import { getNoteContext } from "./noteContext";
import { useNoteContextLabels } from "./useNoteContextLabels";

export function NoteListRow({
 note,
 folders,
 lessonLookup,
 pdfPages,
 onDeleted,
}: {
 note: NoteListItem;
 folders: NoteFolder[];
 lessonLookup: LessonLookup;
 /** Page count of the note's PDF, when it holds one. */
 pdfPages?: number;
 onDeleted: () => void;
}) {
 const t = useTranslations("Notes");
 const locale = useLocale();
 const contextLabels = useNoteContextLabels();
 const context = getNoteContext(note, lessonLookup, contextLabels);
 const updatedAt = new Intl.DateTimeFormat(locale, {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
 }).format(new Date(note.updated_at));
 const folderBreadcrumb = getNoteFolderBreadcrumb(note.folder_id, folders);
 const metadata = [
  pdfPages === undefined ? context.title : t("grid.pdfPages", { count: pdfPages }),
  folderBreadcrumb || note.source_label || contextLabels.categories[note.category],
 ].join(" · ");
 const Icon =
  pdfPages !== undefined
   ? FileText
   : context.kind === "lesson"
     ? BookOpen
     : context.kind === "quick"
       ? Zap
       : NotebookPen;
 const prefetchNote = usePrefetchNote();
 const readingStatusLabel = (status: NonNullable<NoteListItem["reading_status"]>) =>
  t(`readingStatus.${status}`);

 return (
  <article className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center border-b border-border-subtle transition-colors last:border-b-0 hover:bg-surface-muted/70">
   <Link
    href={`/notes/${note.id}`}
    onMouseEnter={() => prefetchNote(note.id)}
    onPointerDown={() => prefetchNote(note.id)}
    className="flex min-w-0 items-center gap-2 self-stretch px-2 py-1 sm:gap-3 sm:px-3"
   >
    <Icon aria-hidden="true" className="size-4 shrink-0 text-foreground-muted" />

    <div className="grid min-w-0 flex-1 gap-0.5">
     <div className="flex min-w-0 items-start gap-1.5">
      <Typography
       variant="bodySmall"
       weight="semibold"
       leading="tight"
       clamp="two"
       className="min-w-0 flex-1"
      >
       {context.displayTitle}
      </Typography>
      {note.reading_status ? (
       <Badge variant="purple" size="sm" casing="natural">
        {readingStatusLabel(note.reading_status)}
       </Badge>
      ) : null}
     </div>

     <Typography
      as="div"
      variant="caption"
      tone="muted"
      weight="medium"
      className="flex min-w-0 gap-1.5"
     >
      <span className="truncate">{metadata}</span>
      <span className="shrink-0">· {updatedAt}</span>
     </Typography>
    </div>
   </Link>

   <div className="flex shrink-0 items-center pe-1 sm:pe-2">
    <NoteItemActions
     note={note}
     folders={folders}
     displayTitle={context.displayTitle}
     onDeleted={onDeleted}
    />
   </div>
  </article>
 );
}
