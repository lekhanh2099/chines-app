"use client";

import type { ReactNode } from "react";
import { MoreHorizontal, PictureInPicture2, Search, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Input } from "@/components/ui/forms/input";
import { Card } from "@/components/ui/layout/card";
import {
 DropdownMenu,
 DropdownMenuCheckboxItem,
 DropdownMenuContent,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import type { UniversalPipMode } from "@/features/hanzihome/components/review/UniversalAmbientPip";

/** Count, search and caller actions above a vocabulary card list. */
export function VocabularyListToolbar({
 totalCount,
 query,
 onQueryChange,
 resultCount,
 actions,
 filters,
}: {
 totalCount: number;
 query: string;
 onQueryChange: (query: string) => void;
 resultCount: number;
 actions: ReactNode;
 filters?: ReactNode;
}) {
 const t = useTranslations("Vocab.cards");

 return (
  <div className="@container/vocab flex min-w-0 flex-wrap items-center gap-2">
   <div className="flex min-w-0 flex-1 basis-52 items-center gap-3">
    <label className="relative flex min-w-0 flex-1 @2xl/vocab:max-w-sm">
     <span className="sr-only">{t("searchLabel")}</span>
     <Input
      type="search"
      density="compact"
      adornment="start"
      value={query}
      onChange={(event) => onQueryChange(event.target.value)}
      placeholder={t("searchPlaceholder")}
      autoComplete="off"
      className="flex-1"
     />
     <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </label>
    <Typography
     variant="caption"
     tone="secondary"
     aria-live="polite"
     className={query ? "shrink-0 tabular-nums" : "hidden shrink-0 tabular-nums @lg/vocab:block"}
    >
     {query ? t("resultCount", { count: resultCount }) : t("count", { count: totalCount })}
    </Typography>
   </div>
   {actions ? (
    <div className="flex shrink-0 items-center gap-1.5 sm:order-last">{actions}</div>
   ) : null}
   {filters ? <div className="min-w-0 basis-full sm:basis-auto">{filters}</div> : null}
  </div>
 );
}

/** Vocabulary dictation and review PiP launchers shared by lesson and article vocabulary lists. */
export function VocabularyPipActions({
 dictationActive,
 reviewActive,
 onToggle,
}: {
 dictationActive: boolean;
 reviewActive: boolean;
 onToggle: (mode: UniversalPipMode) => void;
}) {
 const t = useTranslations("Vocab.cards");

 return (
  <>
   <div className="hidden shrink-0 items-center gap-1.5 @lg/vocab:flex">
    <Button
     type="button"
     size="toolbar"
     variant={dictationActive ? "active" : "outline"}
     onClick={() => onToggle("dictation")}
     aria-pressed={dictationActive}
     aria-label={t("dictationPip")}
     title={t("dictationPipTitle")}
    >
     <Volume2 data-icon="inline-start" />
     <span className="hidden @xl/vocab:inline">{t("dictationPip")}</span>
    </Button>
    <Button
     type="button"
     size="toolbar"
     variant={reviewActive ? "active" : "outline"}
     onClick={() => onToggle("vocab")}
     aria-pressed={reviewActive}
     aria-label={t("reviewPip")}
     title={t("reviewPipTitle")}
    >
     <PictureInPicture2 data-icon="inline-start" />
     <span className="hidden @xl/vocab:inline">{t("reviewPip")}</span>
    </Button>
   </div>
   <div className="shrink-0 @lg/vocab:hidden">
    <DropdownMenu>
     <DropdownMenuTrigger asChild>
      <Button
       size="icon-toolbar"
       variant={dictationActive || reviewActive ? "active" : "outline"}
       aria-label={t("moreActions")}
      >
       <MoreHorizontal />
      </Button>
     </DropdownMenuTrigger>
     <DropdownMenuContent align="end">
      <DropdownMenuCheckboxItem
       checked={dictationActive}
       onCheckedChange={() => onToggle("dictation")}
      >
       {t("dictationPip")}
      </DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem checked={reviewActive} onCheckedChange={() => onToggle("vocab")}>
       {t("reviewPip")}
      </DropdownMenuCheckboxItem>
     </DropdownMenuContent>
    </DropdownMenu>
   </div>
  </>
 );
}

export function VocabularyCardGrid({ children }: { children: ReactNode }) {
 return (
  <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(100%,17.5rem),1fr))] gap-2">
   {children}
  </div>
 );
}

export function VocabularyNoResults({ query }: { query: string }) {
 const t = useTranslations("Vocab.cards");

 return (
  <Card variant="subtle" padding="md" className="text-center">
   <Typography variant="bodySmall" tone="muted">
    {t("noResults", { query })}
   </Typography>
  </Card>
 );
}

/** Toolbar plus empty/no-result states plus the card grid for one vocabulary list. */
export function VocabularyCardList({
 totalCount,
 query,
 onQueryChange,
 resultCount,
 actions,
 children,
}: {
 totalCount: number;
 query: string;
 onQueryChange: (query: string) => void;
 resultCount: number;
 actions: ReactNode;
 children: ReactNode;
}) {
 const t = useTranslations("Vocab.cards");

 if (totalCount === 0) {
  return (
   <Card variant="subtle" padding="md">
    <Typography variant="bodySmall" tone="muted">
     {t("empty")}
    </Typography>
   </Card>
  );
 }

 return (
  <div className="grid min-w-0 gap-2">
   <VocabularyListToolbar
    totalCount={totalCount}
    query={query}
    onQueryChange={onQueryChange}
    resultCount={resultCount}
    actions={actions}
   />
   {resultCount === 0 ? (
    <VocabularyNoResults query={query} />
   ) : (
    <VocabularyCardGrid>{children}</VocabularyCardGrid>
   )}
  </div>
 );
}
