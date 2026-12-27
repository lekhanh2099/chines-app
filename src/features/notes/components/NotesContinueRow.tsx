"use client";

import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";

import { ActionCard } from "@/components/ui/actions/action-card";
import { Typography } from "@/components/ui/display/typography";
import type { getPdfsInProgress } from "@/features/notes/local/note-pdf-progress";
import { useNotePdfCoverImage } from "@/features/notes/pdf/useNotePdfLibrary";
import { Link } from "@/i18n/navigation";
import type { NotePdfAttachment } from "@/services/notes/note-pdf.service";
import type { NoteListItem } from "@/services/notes/notes.service";

type PdfInProgress = ReturnType<typeof getPdfsInProgress<NotePdfAttachment>>[number];

/** The PDFs opened last on this device, each reopening at the page it was left on. */
export function NotesContinueRow({
 items,
 notes,
}: {
 items: PdfInProgress[];
 notes: NoteListItem[];
}) {
 const t = useTranslations("Notes.continue");
 const titles = new Map(notes.map((note) => [note.id, note.title]));
 if (items.length === 0) return null;

 return (
  <section className="grid gap-2" aria-label={t("title")}>
   <Typography as="h2" variant="cardTitle">
    {t("title")}
   </Typography>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {items.map((item) => (
     <ContinueCard
      key={item.attachment.id}
      item={item}
      title={titles.get(item.attachment.note_id) || item.attachment.file_name}
     />
    ))}
   </div>
  </section>
 );
}

function ContinueCard({ item, title }: { item: PdfInProgress; title: string }) {
 const t = useTranslations("Notes.continue");
 const { attachment, page } = item;
 const { hasCover, imageRef } = useNotePdfCoverImage(attachment);

 return (
  <ActionCard asChild padding="sm" className="flex min-w-0 items-center gap-3">
   <Link href={`/notes/${attachment.note_id}`}>
    <span className="grid h-18 w-14 shrink-0 place-items-center overflow-hidden rounded-md border border-border-subtle bg-surface-muted">
     {hasCover ? (
      // oxlint-disable-next-line next/no-img-element -- local object URL of a cover drawn on this device
      <img ref={imageRef} alt="" className="size-full object-cover object-top" draggable={false} />
     ) : (
      <FileText aria-hidden="true" className="size-5 text-foreground-muted" />
     )}
    </span>
    <span className="grid min-w-0 flex-1 gap-1">
     <Typography as="span" variant="bodySmall" weight="bold" clamp="two">
      {title}
     </Typography>
     <Typography as="span" variant="caption" tone="muted">
      {t("page", { page, total: attachment.page_count })}
     </Typography>
     <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-surface-muted">
      <span
       className="block h-full rounded-full bg-primary"
       style={{ inlineSize: `${(page / attachment.page_count) * 100}%` }}
      />
     </span>
    </span>
   </Link>
  </ActionCard>
 );
}
