"use client";

import { Fragment, useCallback, useMemo, useState } from "react";
import { Check, ChevronDown, Pin } from "lucide-react";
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
import { cn } from "@/lib/utils";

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

function BookDropdownRow({
 book,
 isCurrent,
 isPinned,
 lessonCountLabel,
 pinAriaLabel,
 onSelectBook,
 onTogglePin,
}: {
 book: TextbookBookSummary;
 isCurrent: boolean;
 isPinned: boolean;
 lessonCountLabel: string;
 pinAriaLabel: string;
 onSelectBook: () => void;
 onTogglePin: () => void;
}) {
 return (
  <DropdownMenuItem tone={isCurrent ? "accent" : "default"} onSelect={onSelectBook}>
   <Typography as="span" variant="bodySmall" tone="inherit" clamp="one" className="flex-1">
    {book.label}
   </Typography>
   <Typography as="span" variant="caption" tone="muted" className="shrink-0 tabular-nums">
    {lessonCountLabel}
   </Typography>
   {isCurrent ? <Check className="size-4 shrink-0 text-primary" /> : null}
   <Button
    type="button"
    variant="ghost"
    size="icon-xs"
    className="shrink-0"
    onClick={(event) => {
     event.stopPropagation();
     event.preventDefault();
     onTogglePin();
    }}
    title={pinAriaLabel}
    aria-label={pinAriaLabel}
    aria-pressed={isPinned}
   >
    <Pin
     className={cn(
      "size-3.5 transition-colors",
      isPinned ? "fill-primary text-primary" : "text-foreground-muted",
     )}
    />
   </Button>
  </DropdownMenuItem>
 );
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
 const { state: learningState, updateSettings } = useLearningState();

 const allBooks = useMemo(() => getStudyTextbookCatalog(), []);
 const pinnedBookKeys = useMemo(
  () => learningState.settings.pinnedBooks ?? [],
  [learningState.settings.pinnedBooks],
 );
 const pinnedBookSet = useMemo(() => new Set(pinnedBookKeys), [pinnedBookKeys]);
 const pinnedBooks = useMemo(() => {
  const byKey = new Map<string, TextbookBookSummary>(allBooks.map((book) => [book.key, book]));
  return pinnedBookKeys.flatMap((key) => {
   const matched = byKey.get(key);
   return matched ? [matched] : [];
  });
 }, [allBooks, pinnedBookKeys]);

 const groups = useMemo(
  () =>
   [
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
   ].filter((group) => group.books.length > 0),
  [allBooks, tLibrary],
 );

 const handleSelectBook = useCallback(
  (book: TextbookBookSummary) => {
   setOpen(false);
   if (book.key === currentBookKey) return;
   router.push(resolveBookResumeHref(book, learningState.settings.bookResume));
  },
  [currentBookKey, learningState.settings.bookResume, router],
 );

 const handleTogglePinBook = useCallback(
  (bookKey: string) => {
   const nextPinned = pinnedBookSet.has(bookKey)
    ? pinnedBookKeys.filter((key) => key !== bookKey)
    : [...pinnedBookKeys, bookKey];
   updateSettings({ pinnedBooks: nextPinned });
  },
  [pinnedBookKeys, pinnedBookSet, updateSettings],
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
     className="min-w-0 max-w-[min(8.25rem,36vw)] sm:max-w-[14rem]"
    >
     <span className="truncate">{currentBookLabel}</span>
     <ChevronDown data-icon="inline-end" className="size-4 shrink-0 text-foreground-muted" />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent
    align="start"
    width="lg"
    className="max-h-[min(32rem,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto"
   >
    {pinnedBooks.length > 0 ? (
     <>
      <DropdownMenuGroup>
       <DropdownMenuLabel>{t("pinnedBooksCount", { count: pinnedBooks.length })}</DropdownMenuLabel>
       {pinnedBooks.map((book) => (
        <BookDropdownRow
         key={`pinned:${book.id}`}
         book={book}
         isCurrent={book.key === currentBookKey}
         isPinned
         lessonCountLabel={tLibrary("lessonCount", { count: book.lessons.length })}
         pinAriaLabel={t("unpinBook")}
         onSelectBook={() => handleSelectBook(book)}
         onTogglePin={() => handleTogglePinBook(book.key)}
        />
       ))}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
     </>
    ) : null}
    {groups.map((group, groupIndex) => (
     <Fragment key={group.key}>
      {groupIndex > 0 ? <DropdownMenuSeparator /> : null}
      <DropdownMenuGroup>
       <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
       {group.books.map((book) => {
        const isPinned = pinnedBookSet.has(book.key);
        return (
         <BookDropdownRow
          key={book.id}
          book={book}
          isCurrent={book.key === currentBookKey}
          isPinned={isPinned}
          lessonCountLabel={tLibrary("lessonCount", { count: book.lessons.length })}
          pinAriaLabel={isPinned ? t("unpinBook") : t("pinBook")}
          onSelectBook={() => handleSelectBook(book)}
          onTogglePin={() => handleTogglePinBook(book.key)}
         />
        );
       })}
      </DropdownMenuGroup>
     </Fragment>
    ))}
   </DropdownMenuContent>
  </DropdownMenu>
 );
}
