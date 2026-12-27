"use client";

import type { ComponentProps, ReactNode } from "react";
import { BookOpen, FileText, NotebookPen, Zap } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { usePrefetchNote } from "@/features/notes/hooks/useNotesList";
import { useNotePdfCoverImage } from "@/features/notes/pdf/useNotePdfLibrary";
import { Link } from "@/i18n/navigation";
import type { NotePdfAttachment } from "@/services/notes/note-pdf.service";
import type { NoteFolder, NoteListItem } from "@/services/notes/notes.service";

import { NoteItemActions } from "./NoteItemActions";
import type { getNoteContext } from "./noteContext";

type NoteContext = ReturnType<typeof getNoteContext>;

/** A library note as a cover with its title, kind, date and actions, all in one card. */
export function NoteGridCard({
 note,
 folders,
 context,
 cover,
 pdfPages,
 onDeleted,
}: {
 note: NoteListItem;
 folders: NoteFolder[];
 context: NoteContext;
 cover: ReactNode;
 /** Page count of the note's PDF, when it has one. */
 pdfPages?: number;
 onDeleted: () => void;
}) {
 const t = useTranslations("Notes");
 const locale = useLocale();
 const prefetchNote = usePrefetchNote();
 const updatedAt = new Intl.DateTimeFormat(locale, {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
 }).format(new Date(note.updated_at));
 const kind = pdfPages ? t("grid.pdfPages", { count: pdfPages }) : context.title;
 const status = note.reading_status ? `${t(`readingStatus.${note.reading_status}`)} · ` : "";

 return (
  <Card
   asChild
   variant="interactive"
   padding="none"
   className="grid min-w-0 content-start overflow-hidden"
  >
   <article>
    <Link
     href={`/notes/${note.id}`}
     onMouseEnter={() => prefetchNote(note.id)}
     onPointerDown={() => prefetchNote(note.id)}
     aria-label={context.displayTitle}
     className="block aspect-[3/2] overflow-hidden border-b border-border-subtle"
    >
     {cover}
    </Link>
    <div className="flex min-w-0 items-start gap-1 py-2 pr-1 pl-3">
     <div className="grid min-w-0 flex-1 gap-0.5">
      <Typography
       as="h3"
       variant="bodySmall"
       weight="bold"
       clamp="one"
       title={context.displayTitle}
      >
       {context.displayTitle}
      </Typography>
      <Typography as="p" variant="caption" tone="muted" clamp="one">
       {kind}
      </Typography>
      <Typography as="p" variant="caption" tone="muted" clamp="one">
       {status}
       {updatedAt}
      </Typography>
     </div>
     <NoteItemActions
      note={note}
      folders={folders}
      displayTitle={context.displayTitle}
      onDeleted={onDeleted}
     />
    </div>
   </article>
  </Card>
 );
}

/** Page 1 of the note's PDF, or a PDF placeholder until this device has drawn it. */
export function NotePdfCover({ attachment }: { attachment: NotePdfAttachment }) {
 const { hasCover, imageRef } = useNotePdfCoverImage(attachment);

 return hasCover ? (
  // oxlint-disable-next-line next/no-img-element -- local object URL of a cover drawn on this device
  <img
   ref={imageRef}
   alt=""
   className="size-full bg-surface object-cover object-top"
   draggable={false}
  />
 ) : (
  <div className="grid size-full place-items-center bg-surface-muted">
   <FileText aria-hidden="true" className="size-7 text-foreground-muted" />
  </div>
 );
}

/** Text notes share a neutral cover and use the icon to distinguish their kind. */
export function NoteNotebookCover({ context }: { context: NoteContext }) {
 const tile: ComponentProps<typeof IconTile>["tone"] =
  context.kind === "lesson" ? "success" : context.kind === "quick" ? "warning" : "accent";
 return (
  <div className="size-full p-3">
   <IconTile tone={tile} size="sm">
    {context.kind === "lesson" ? (
     <BookOpen />
    ) : context.kind === "quick" ? (
     <Zap />
    ) : (
     <NotebookPen />
    )}
   </IconTile>
  </div>
 );
}
