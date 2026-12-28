"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, List, RotateCw, Search } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Input } from "@/components/ui/forms/input";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Card } from "@/components/ui/layout/card";
import type { RadicalCharacterView } from "@/features/hanzihome/radical-characters/radical-characters.schemas";
import { useDebounce } from "@/hooks/useDebounce";
import { PHONE_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { AddWordButton } from "./AddWordButton";
import { getUniqueChineseCharacters } from "./hanzi-characters";
import { buildStoreLists, type StoreListItem } from "./store-lists";
import { useLearnerStoreWords } from "./useLearnerWords";
import { VocabularyEntryCard } from "./VocabularyEntryCard";
import { paginateVocabulary, type VocabularyEntry } from "./vocabulary-index";
import { VocabularyWordSheetProvider } from "./VocabularyWordSheet";

/** One page of the store as the server found it. */
export type StorePage = {
 query: string;
 items: VocabularyEntry[];
 total: number;
 page: number;
 pageCount: number;
};

/** The filter that shows every word; the others show a list of the learner. */
export const WHOLE_STORE = "all";
const ADDED_WORDS = "added";

function storeHref(pathname: string, query: string, page: number) {
 const params = new URLSearchParams();
 if (query) params.set("q", query);
 if (page > 1) params.set("page", String(page));
 const search = params.toString();
 return search ? `${pathname}?${search}` : pathname;
}

/** The lists of the page, with what the learner added and changed. */
function useStoreLists({ query, items, total, page }: StorePage) {
 const { learner, ...request } = useLearnerStoreWords(true);
 const lists = useMemo(
  () => buildStoreLists({ ...learner, query, page, storeItems: items, storeTotal: total }),
  [items, learner, page, query, total],
 );
 return { ...lists, ...request };
}

/** The search box. A settled text goes into the address, where the server reads it. */
function StoreSearch({ query }: { query: string }) {
 const t = useTranslations("Inspector.store");
 const router = useRouter();
 const pathname = usePathname();
 const isPhone = useMediaQuery(PHONE_QUERY);
 const [draft, setDraft] = useState(query);
 const [syncedQuery, setSyncedQuery] = useState(query);
 const debouncedDraft = useDebounce(draft.trim(), 300);

 // History navigation changes `query` without remounting: adopt it as the draft.
 if (query !== syncedQuery) {
  setSyncedQuery(query);
  setDraft(query);
 }

 useEffect(() => {
  // Only a settled local edit may rewrite the URL, never a stale debounced value.
  if (debouncedDraft === draft.trim() && debouncedDraft !== query) {
   router.replace(storeHref(pathname, debouncedDraft, 1), { scroll: false });
  }
 }, [debouncedDraft, draft, pathname, query, router]);

 return (
  <div className="relative min-w-0 flex-1 xl:min-w-60">
   <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
   <Input
    value={draft}
    onChange={(event) => setDraft(event.target.value)}
    placeholder={t(isPhone ? "searchPlaceholderShort" : "searchPlaceholder")}
    aria-label={t("searchAria")}
    adornment="start"
   />
  </div>
 );
}

/** Says why the list has no words to show, and what to do about it. */
function StoreNotice({ text, children }: { text: string; children: ReactNode }) {
 return (
  <Card variant="subtle" padding="lg" className="grid justify-items-center gap-2">
   <Typography as="p" variant="label" align="center">
    {text}
   </Typography>
   {children}
  </Card>
 );
}

/** The words of one page, as cards. A word opens over the list, with the rest of the page around it. */
function StoreWords({
 words,
 view,
 children,
}: {
 words: StoreListItem[];
 view: RadicalCharacterView;
 /** What stands in for a page without words. */
 children: ReactNode;
}) {
 return (
  // Around the notice as well: undoing the edit of the last word on show leaves its sheet open.
  <VocabularyWordSheetProvider words={words.map(({ entry }) => entry.hanzi)}>
   {words.length > 0 ? (
    <ul
     className={cn(
      "grid min-w-0 gap-2",
      view === "grid" ? "sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : "grid-cols-1",
     )}
    >
     {words.map((word) => (
      <li key={word.id} className="min-w-0">
       <VocabularyEntryCard item={word} />
      </li>
     ))}
    </ul>
   ) : (
    children
   )}
  </VocabularyWordSheetProvider>
 );
}

/** The whole vocabulary as the learner has it: to search, to filter, to page through and to add to. */
export function VocabularyStore({
 view,
 onViewChange,
 filter,
 onFilterChange,
 studyButton,
 ...storePage
}: StorePage & {
 view: RadicalCharacterView;
 onViewChange: (view: RadicalCharacterView) => void;
 filter: string;
 onFilterChange: (filter: string) => void;
 /** Leads to studying by lesson. */
 studyButton: ReactNode;
}) {
 const { query } = storePage;
 const t = useTranslations("Inspector.store");
 const common = useTranslations("Common.actions");
 const format = useFormatter();
 const pathname = usePathname();
 const isPhone = useMediaQuery(PHONE_QUERY);
 const { all, added, edited, saved, isLoading, isError, refetch } = useStoreLists(storePage);

 const learnerLists = [
  {
   key: ADDED_WORDS,
   label: t("filters.added"),
   words: added,
   isMissing: false,
   emptyText: t("emptyAdded"),
   emptyHelp: t("emptyAddedHelp"),
  },
  {
   key: "edited",
   label: t("filters.edited"),
   words: edited,
   // Only the store has the words behind the edits.
   isMissing: isError,
   emptyText: t("emptyEdited"),
   emptyHelp: t("emptyEditedHelp"),
  },
  {
   key: "saved",
   label: t("filters.saved"),
   words: saved,
   isMissing: false,
   emptyText: t("emptySaved"),
   emptyHelp: t("emptySavedHelp"),
  },
 ];
 const learnerList = learnerLists.find(({ key }) => key === filter);
 const chips = [
  { key: WHOLE_STORE, label: t("filters.all"), count: format.number(all.total) },
  ...learnerLists.map(({ key, label, words, isMissing }) => ({
   key,
   label,
   count: isLoading || isMissing ? "" : format.number(words.length),
  })),
 ];

 // The pages of a learner's list are turned here, those of the store by the server.
 const listKey = `${filter}:${query}`;
 const [turned, setTurned] = useState({ listKey, page: 1 });
 const shown = learnerList
  ? paginateVocabulary(learnerList.words, turned.listKey === listKey ? turned.page : 1)
  : { ...storePage, items: all.items, total: all.total };

 const pagerButton = (page: number, label: string, icon: ReactNode) => {
  const isReachable = page >= 1 && page <= shown.pageCount;
  return isReachable && !learnerList ? (
   <Button asChild variant="outline" size="icon-toolbar">
    <Link href={storeHref(pathname, query, page)} aria-label={label} title={label}>
     {icon}
    </Link>
   </Button>
  ) : (
   <Button
    type="button"
    variant="outline"
    size="icon-toolbar"
    disabled={!isReachable}
    aria-label={label}
    title={label}
    onClick={() => setTurned({ listKey, page })}
   >
    {icon}
   </Button>
  );
 };

 return (
  <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2">
   <div className="grid min-w-0 gap-2">
    {/* One row on a wide screen; on others the search and the add button come first. */}
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <div className="flex w-full min-w-0 items-center gap-2 xl:contents">
      <StoreSearch query={query} />
      <AddWordButton
       size={isPhone ? "touch" : "toolbar"}
       className="xl:order-last"
       hanzi={all.total === 0 && getUniqueChineseCharacters(query).length > 0 ? query : ""}
      />
     </div>
     <div className="flex w-full min-w-0 items-center justify-between gap-2 md:justify-start xl:contents">
      <SegmentedControl<RadicalCharacterView>
       value={view}
       items={[
        { key: "grid", label: t("grid"), icon: LayoutGrid },
        { key: "list", label: t("list"), icon: List },
       ]}
       onChange={onViewChange}
       density="toolbar"
       iconOnlyOnMobile
       aria-label={t("viewAria")}
       className="w-auto"
      />
      <nav aria-label={t("pagerAria")} className="flex shrink-0 items-center gap-1">
       {pagerButton(shown.page - 1, t("previous"), <ChevronLeft />)}
       <Typography as="span" variant="label" tone="muted" className="tabular-nums">
        {t("page", { page: shown.page, pageCount: shown.pageCount })}
       </Typography>
       {pagerButton(shown.page + 1, t("next"), <ChevronRight />)}
      </nav>
      {studyButton}
     </div>
    </div>

    <div
     role="group"
     aria-label={t("filtersAria")}
     className="no-scrollbar flex min-w-0 items-center gap-2 overflow-x-auto py-0.5 *:shrink-0"
    >
     {chips.map(({ key, label, count }) => (
      <Chip
       key={key}
       size="lg"
       variant={key === filter ? "accent" : "default"}
       pressed={key === filter}
       onClick={() => onFilterChange(key)}
      >
       {label}
       {count ? <span className="tabular-nums">{count}</span> : null}
      </Chip>
     ))}
    </div>
    <Typography
     as="p"
     variant="bodySmall"
     tone="muted"
     aria-live="polite"
     className={query ? undefined : "sr-only"}
    >
     {query ? t("results", { count: shown.total, query }) : null}
    </Typography>
   </div>

   <div
    key={`${listKey}:${shown.page}`}
    className="grid min-h-0 content-start gap-2 overflow-x-hidden overflow-y-auto scrollbar-soft"
   >
    {learnerList && isLoading ? (
     <AppLoading variant="section" />
    ) : learnerList?.isMissing ? (
     <StoreNotice text={t("listError")}>
      <Button type="button" variant="outline" size="toolbar" onClick={() => void refetch()}>
       <RotateCw data-icon="inline-start" />
       {common("retry")}
      </Button>
     </StoreNotice>
    ) : (
     <StoreWords words={shown.items} view={view}>
      <StoreNotice text={(!query && learnerList?.emptyText) || t("empty")}>
       <Typography as="p" variant="bodySmall" tone="muted" align="center">
        {(!query && learnerList?.emptyHelp) || t("emptyHelp")}
       </Typography>
      </StoreNotice>
     </StoreWords>
    )}
    {!learnerList && all.hasMoreAdded ? (
     <Button
      type="button"
      variant="outline"
      size="touch"
      onClick={() => onFilterChange(ADDED_WORDS)}
     >
      {t("moreAdded", { count: added.length })}
     </Button>
    ) : null}
   </div>
  </div>
 );
}
