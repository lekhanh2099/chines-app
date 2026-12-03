"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/actions/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Card } from "@/components/ui/layout/card";
import { useHanziHomeRuntime } from "@/features/hanzihome/context/runtime";
import { useCreateLessonLinkedNote } from "@/features/notes/hooks/useCreateLessonLinkedNote";
import { useLessonLinkedNote } from "@/features/notes/hooks/useLessonLinkedNote";

import { createLessonReadingContent, createPersonalNoteContent } from "./lessonNoteContent";

const LessonSplitNoteEditor = dynamic(
 () => import("./LessonSplitNoteEditor").then((module) => module.LessonSplitNoteEditor),
 { loading: () => <AppLoading variant="section" /> },
);

export function LessonNoteAccessCard({ compact = false }: { compact?: boolean }) {
 const { lesson } = useHanziHomeRuntime();
 const linkedNoteQuery = useLessonLinkedNote(
  lesson.id,
  "main",
  lesson.legacyLessonId ? [lesson.legacyLessonId] : [],
 );
 const createNoteMutation = useCreateLessonLinkedNote();
 const note = linkedNoteQuery.data;
 const isCreating = createNoteMutation.isPending;

 const defaultReadingContent = useMemo(() => createLessonReadingContent(lesson), [lesson]);

 const handleCreate = () => {
  createNoteMutation.mutate(
   {
    lessonId: lesson.id,
    relationType: "main",
    title: `${lesson.bookTitle ? `${lesson.bookTitle} · ` : ""}Bài ${lesson.lessonNumber} · ${lesson.title}`,
    category: "general",
    tags: ["hanzihome", lesson.id, "lesson-note"],
    content: createPersonalNoteContent(lesson),
   },
   {
    onSuccess: () => toast.success("Đã tạo ghi chú cho bài học"),
    onError: () => toast.error("Không tạo được ghi chú cho bài học"),
   },
  );
 };

 if (note && !linkedNoteQuery.isLoading) {
  return (
   <LessonSplitNoteEditor
    key={note.id}
    noteId={note.id}
    fillHeight={compact}
    defaultReadingContent={defaultReadingContent}
   />
  );
 }

 return (
  <Card padding="lg" className={compact ? "h-full min-h-0" : undefined}>
   <div className={compact ? "grid h-full min-h-0 gap-4" : "grid gap-4"}>
    {linkedNoteQuery.isLoading ? (
     <AppLoading variant="section" label="Đang kiểm tra ghi chú của bài" />
    ) : (
     <Button
      type="button"
      onClick={handleCreate}
      disabled={isCreating}
      variant="outline"
      align="start"
      wrap="normal"
     >
      {isCreating ? (
       <span className="inline-flex items-center gap-2">
        <Loader2 className="animate-spin" />
        Đang tạo ghi chú cho bài...
       </span>
      ) : (
       "Chưa có ghi chú riêng cho bài này. Bấm để tạo ghi chú liên kết với bài học."
      )}
     </Button>
    )}
   </div>
  </Card>
 );
}
