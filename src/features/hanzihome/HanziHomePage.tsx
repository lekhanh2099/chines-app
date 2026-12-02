"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

import { AppLoading } from "@/components/ui/feedback/app-loading";
import { HanziHomeLibraryHome } from "@/features/hanzihome/HanziHomeLibraryHome";
import type { TextbookBookSummary } from "@/features/hanzihome/static-json/textbook-catalog";

const HanziHomeWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/HanziHomeWorkspace").then((module) => module.HanziHomeWorkspace),
 { loading: () => <AppLoading variant="page" /> },
);

export function HanziHomePage({ textbooks }: { textbooks: TextbookBookSummary[] }) {
 const searchParams = useSearchParams();
 const hasWorkspaceTarget =
  searchParams.has("courseId") ||
  searchParams.has("lesson") ||
  searchParams.has("lessonId") ||
  searchParams.has("module");

 return hasWorkspaceTarget ? (
  <HanziHomeWorkspace />
 ) : (
  <HanziHomeLibraryHome textbooks={textbooks} />
 );
}
