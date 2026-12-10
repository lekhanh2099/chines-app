"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Bookmark, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";

/** Lesson utilities stay with the lesson header, separate from module and audio controls. */
export function BusinessChineseLessonActions({
 isLessonBookmarked,
 onToggleLessonBookmark,
}: {
 isLessonBookmarked: boolean;
 onToggleLessonBookmark: () => void;
}) {
 const t = useTranslations("BusinessChinese");
 const bookmarkLabel = isLessonBookmarked ? t("unbookmarkLesson") : t("bookmarkLesson");

 return (
  <DropdownMenu>
   <DropdownMenuTrigger asChild>
    <Button variant="ghost" size="icon-toolbar" aria-label={t("lessonOptions")}>
     <MoreHorizontal />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent align="start" width="md">
    <DropdownMenuLabel>{t("lessonOptions")}</DropdownMenuLabel>
    <DropdownMenuItem onSelect={onToggleLessonBookmark}>
     <Bookmark />
     {bookmarkLabel}
    </DropdownMenuItem>
   </DropdownMenuContent>
  </DropdownMenu>
 );
}

/** Reader commands and contextual section navigation share the module row. */
export function BusinessChineseDesktopTabActions({
 readerToolbar,
 grammarNavigationMenu,
}: {
 readerToolbar: ReactNode;
 grammarNavigationMenu?: ReactNode;
}) {
 return (
  <>
   {readerToolbar}
   {grammarNavigationMenu}
  </>
 );
}
