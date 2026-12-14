"use client";

import { Fragment, useCallback, useMemo, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuGroup,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { buildTextbookHref } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import {
 getStudyTextbookCatalog,
 type TextbookBookSummary,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { useRouter as useLocalizedRouter } from "@/i18n/navigation";

function resolveBookResumeHref(
 book: TextbookBookSummary,
 bookResume: ReturnType<typeof useLearningState>["state"]["settings"]["bookResume"],
) {
 const resume = bookResume?.[`static:${book.id}`];
 const matchedLesson = book.lessons.find((item) => item.id === resume?.lessonId);
 const targetLesson = matchedLesson ?? book.lessons[0];
 const href = buildTextbookHref(book.key, targetLesson?.number ?? 1);
 if (matchedLesson && resume?.module) {
  return `${href}&tab=${encodeURIComponent(resume.module)}`;
 }
 return href;
}

export function BusinessChineseBookSelector({
 currentBookKey,
 currentBookLabel,
 focusModeEnabled,
}: {
 currentBookKey: TextbookLesson["bookKey"];
 currentBookLabel: string;
 focusModeEnabled: boolean;
}) {
 const t = useTranslations("BusinessChinese");
 const tLibrary = useTranslations("Common.library");
 const router = useLocalizedRouter();
 const [open, setOpen] = useState(false);
 const { state: learningState } = useLearningState();

 const groups = useMemo(() => {
  const allBooks = getStudyTextbookCatalog();
  return [
   {
    key: "hanyu",
    label: tLibrary("groups.hanyu.title"),
    books: allBooks.filter((book) => book.key.startsWith("hanyu-")),
   },
   {
    key: "boya",
    label: tLibrary("groups.boya.title"),
    books: allBooks.filter((book) => book.key.startsWith("boya-")),
   },
   {
    key: "specialized",
    label: tLibrary("filters.specialized"),
    books: allBooks.filter(
     (book) => !book.key.startsWith("hanyu-") && !book.key.startsWith("boya-"),
    ),
   },
  ].filter((group) => group.books.length > 0);
 }, [tLibrary]);

 const handleSelectBook = useCallback(
  (book: TextbookBookSummary) => {
   setOpen(false);
   if (book.key === currentBookKey) return;
   router.push(resolveBookResumeHref(book, learningState.settings.bookResume));
  },
  [currentBookKey, learningState.settings.bookResume, router],
 );

 return (
  <DropdownMenu open={open} onOpenChange={setOpen}>
   <DropdownMenuTrigger asChild>
    <Button
     type="button"
     variant="ghost"
     size="toolbar"
     disabled={focusModeEnabled}
     aria-label={t("bookSelectLabel")}
     title={currentBookLabel}
     className="max-w-[9rem] sm:max-w-[14rem]"
    >
     <span className="truncate">{currentBookLabel}</span>
     <ChevronDown data-icon="inline-end" className="size-4 shrink-0 text-foreground-muted" />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent
    align="start"
    width="lg"
    className="max-h-[min(26rem,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto"
   >
    {groups.map((group, groupIndex) => (
     <Fragment key={group.key}>
      {groupIndex > 0 ? <DropdownMenuSeparator /> : null}
      <DropdownMenuGroup>
       <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
       {group.books.map((book) => {
        const isCurrent = book.key === currentBookKey;
        return (
         <DropdownMenuItem
          key={book.id}
          tone={isCurrent ? "accent" : "default"}
          onSelect={() => handleSelectBook(book)}
         >
          <Typography as="span" variant="bodySmall" tone="inherit" clamp="one" className="flex-1">
           {book.label}
          </Typography>
          <Typography as="span" variant="caption" tone="muted" className="shrink-0 tabular-nums">
           {tLibrary("lessonCount", { count: book.lessons.length })}
          </Typography>
          {isCurrent ? <Check className="size-4 shrink-0 text-primary" /> : null}
         </DropdownMenuItem>
        );
       })}
      </DropdownMenuGroup>
     </Fragment>
    ))}
   </DropdownMenuContent>
  </DropdownMenu>
 );
}
