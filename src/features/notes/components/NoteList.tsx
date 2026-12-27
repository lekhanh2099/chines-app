"use client";

import { useMemo } from "react";
import { FileText } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { EmptyState } from "@/components/patterns/empty-state";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import type { NoteLibraryView } from "@/features/notes/local/note-library-view";
import type { useNotePdfLibrary } from "@/features/notes/pdf/useNotePdfLibrary";
import type { NoteFolder, NoteListItem } from "@/services/notes/notes.service";
import { getNoteLibraryPage, groupNoteLibraryByMonth } from "@/features/notes/note-library-utils";

import { getNoteContext, type LessonLookup } from "./noteContext";
import { NoteCreateDialog } from "./NoteCreateDialog";
import { NoteGridCard, NoteNotebookCover, NotePdfCover } from "./NoteGridCard";
import { NoteImportButton } from "./NoteImportButton";
import { NoteListRow } from "./NoteListRow";
import { useNoteContextLabels } from "./useNoteContextLabels";

export function NoteList({
 notes,
 view,
 folders,
 lessonLookup,
 page,
 onPageChange,
 groupByMonth = false,
 pdfLibrary: { byNoteId, forgetDeletedNote },
}: {
 notes: NoteListItem[];
 view: NoteLibraryView;
 folders: NoteFolder[];
 lessonLookup: LessonLookup;
 page: number;
 onPageChange: (page: number) => void;
 groupByMonth?: boolean;
 pdfLibrary: ReturnType<typeof useNotePdfLibrary>;
}) {
 const t = useTranslations("Notes");
 const locale = useLocale();
 const contextLabels = useNoteContextLabels();
 const visiblePage = useMemo(() => getNoteLibraryPage(notes, page), [notes, page]);
 const groups = useMemo(
  () => groupNoteLibraryByMonth(visiblePage.notes, locale, groupByMonth),
  [groupByMonth, locale, visiblePage.notes],
 );

 if (notes.length === 0) {
  return (
   <div className="flex items-center justify-center px-4 py-10">
    <EmptyState
     className="max-w-sm"
     size="compact"
     icon={<FileText />}
     title={t("list.emptyTitle")}
     description={t("list.emptyDescription")}
     actions={
      <>
       <NoteImportButton />
       <NoteCreateDialog folders={folders} />
      </>
     }
    />
   </div>
  );
 }

 return (
  <div className="grid gap-3">
   {groups.map(([month, monthNotes]) => (
    <section key={month || "all"} className="grid gap-2">
     {month ? (
      <Typography
       as="h2"
       variant="sectionTitle"
       tone="secondary"
       weight="black"
       transform="capitalize"
       className="px-1"
      >
       {month}
      </Typography>
     ) : null}
     {view === "grid" ? (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(13rem,42vw),1fr))] gap-3">
       {monthNotes.map((note) => {
        const context = getNoteContext(note, lessonLookup, contextLabels);
        const pdf = byNoteId.get(note.id);
        return (
         <NoteGridCard
          key={note.id}
          note={note}
          folders={folders}
          context={context}
          cover={pdf ? <NotePdfCover attachment={pdf} /> : <NoteNotebookCover context={context} />}
          pdfPages={pdf?.page_count}
          onDeleted={() => forgetDeletedNote(note.id)}
         />
        );
       })}
      </div>
     ) : (
      <div className="grid min-w-0">
       {monthNotes.map((note) => (
        <NoteListRow
         key={note.id}
         note={note}
         folders={folders}
         lessonLookup={lessonLookup}
         pdfPages={byNoteId.get(note.id)?.page_count}
         onDeleted={() => forgetDeletedNote(note.id)}
        />
       ))}
      </div>
     )}
    </section>
   ))}
   {visiblePage.totalPages > 1 ? (
    <nav
     aria-label={t("list.pagination")}
     className="flex flex-wrap items-center justify-end gap-2"
    >
     <Typography variant="caption" tone="muted" className="mr-auto" aria-live="polite">
      {t("list.range", { start: visiblePage.start, end: visiblePage.end, total: notes.length })}
     </Typography>
     <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={visiblePage.page <= 1}
      onClick={() => {
       onPageChange(visiblePage.page - 1);
      }}
     >
      {t("list.previous")}
     </Button>
     <Typography as="span" variant="bodySmall" tone="muted">
      {t("list.page", { page: visiblePage.page, total: visiblePage.totalPages })}
     </Typography>
     <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={visiblePage.page >= visiblePage.totalPages}
      onClick={() => {
       onPageChange(visiblePage.page + 1);
      }}
     >
      {t("list.next")}
     </Button>
    </nav>
   ) : null}
  </div>
 );
}
