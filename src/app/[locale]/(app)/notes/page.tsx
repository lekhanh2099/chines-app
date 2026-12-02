"use client";

import { Suspense } from "react";

import { AppLoading } from "@/components/ui/feedback/app-loading";
import { NotesWorkspace } from "@/features/notes/components/NotesWorkspace";

export default function NotesPage() {
 return (
  <Suspense fallback={<AppLoading variant="page" />}>
   <NotesWorkspace />
  </Suspense>
 );
}
