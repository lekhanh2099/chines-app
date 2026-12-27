"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, List, PictureInPicture2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { Badge } from "@/components/ui/display/badge";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Card } from "@/components/ui/layout/card";
import {
 HanziText,
 PinyinText,
 StudyInstructionText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 VocabularyListToolbar,
 VocabularyNoResults,
} from "@/features/hanzihome/components/lesson-overview/overview/VocabularyCardList";
import { VocabVaultToggleButton } from "@/features/hanzihome/components/lesson-overview/overview/VocabPreviewRow";
import { CharacterNoteHint } from "@/features/hanzihome/radical-characters/CharacterNoteHint";
import { WordOccurrencesHint } from "@/features/hanzihome/vocabulary-index/WordOccurrencesHint";
import { VocabularyWordLink } from "@/features/hanzihome/vocabulary-index/VocabularyWordLink";
import { VocabularyWordSheetProvider } from "@/features/hanzihome/vocabulary-index/VocabularyWordSheet";
import { matchesVocabularyQuery } from "@/features/hanzihome/components/lesson-overview/overview/vocabulary-search";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import type { RadicalCharacterView } from "@/features/hanzihome/radical-characters/radical-characters.schemas";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import { cn } from "@/lib/utils";
import type { useVocabStudyHubDeck } from "./useVocabStudyHubDeck";
import { filterHubVocab } from "./vocab-hub-model";
import {
 countVocabWeakness,
 isWeakVocabEntry,
 useVocabWeaknessMap,
 vocabWeaknessEntry,
} from "./vocab-weakness-store";

type VocabStudyHubDeck = ReturnType<typeof useVocabStudyHubDeck>;

const pageSize = 12;
/** Words up to this length get the large display size; longer ones drop to card size. */
const LONG_WORD_LENGTH = 3;

/**
 * The "Từ vựng" area: lesson and weak/hard filter chips, search, grid/list view, pages of word
 * cards. The view is kept mounted (only hidden) while the deck is studied in PiP.
 */
export function UnifiedVocabStudyHubInlineFlow({
 headingId,
 summary,
 action,
 isExternalOpen,
 fillHeight = false,
 activeBundle,
 lessonLabels,
 onReturnFromExternal,
}: {
 headingId: string;
 /** Word count plus weak/hard counts, shown beside the "Từ vựng" title. */
 summary: string;
 /** The PiP launcher, kept visible while the deck is studied in PiP. */
 action: ReactNode;
 isExternalOpen: boolean;
 /** From `lg`, title, filters and search stay put and only the cards scroll. */
 fillHeight?: boolean;
 activeBundle: VocabStudyHubDeck["activeBundle"];
 /** Short source label for each `lessonId` of the deck (lesson or IT topic). */
 lessonLabels: ReadonlyMap<string, string>;
 onReturnFromExternal: () => void;
}) {
 const t = useTranslations("BusinessChinese");
 const tHub = useTranslations("BusinessChinese.vocabHub.workspace");
 const tPager = useTranslations("Inspector.store");
 const weaknessMap = useVocabWeaknessMap();
 const [query, setQuery] = useState("");
 const [filter, setFilter] = useState("all");
 const [view, setView] = useState<RadicalCharacterView>("grid");
 const [page, setPage] = useState(1);
 const { vocabItems } = activeBundle;
 const weakness = countVocabWeakness(vocabItems, weaknessMap);
 const lessonChips = [...new Set(vocabItems.map((item) => item.lessonId ?? ""))].flatMap(
  (lessonId) => {
   const label = lessonLabels.get(lessonId);
   return label ? [{ lessonId, label }] : [];
  },
 );
 // A chip whose words left the deck (or whose weak words were fixed) falls back to "Tất cả".
 const isFilterAvailable =
  filter === "all" ||
  (filter === "weak" && weakness.weak > 0) ||
  (filter === "hard" && weakness.hard > 0) ||
  lessonChips.some((chip) => filter === `lesson:${chip.lessonId}`);
 const activeFilter = isFilterAvailable ? filter : "all";
 const matches = filterHubVocab(vocabItems, activeFilter, weaknessMap).filter((item) =>
  matchesVocabularyQuery(query, [
   item.hanzi,
   item.pinyin,
   item.meaning.hanviet,
   getVocabDisplayMeaning(item),
   item.examples[0]?.source_ref ?? "",
  ]),
 );
 const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
 const currentPage = Math.min(page, pageCount);
 const pageItems = matches.slice((currentPage - 1) * pageSize, currentPage * pageSize);
 const selectFilter = (value: string) => {
  setFilter(value);
  setPage(1);
 };

 const renderPager = () =>
  pageCount > 1 ? (
   <nav aria-label={tPager("pagerAria")} className="flex items-center gap-1">
    <Button
     type="button"
     variant="outline"
     size="icon-toolbar"
     disabled={currentPage === 1}
     onClick={() => setPage(currentPage - 1)}
     aria-label={tPager("previous")}
    >
     <ChevronLeft />
    </Button>
    <Typography
     as="span"
     variant="label"
     tone="muted"
     className="px-1.5 tabular-nums"
     aria-live="polite"
    >
     {tPager("page", { page: currentPage, pageCount })}
    </Typography>
    <Button
     type="button"
     variant="outline"
     size="icon-toolbar"
     disabled={currentPage === pageCount}
     onClick={() => setPage(currentPage + 1)}
     aria-label={tPager("next")}
    >
     <ChevronRight />
    </Button>
   </nav>
  ) : null;

 return (
  <div
   className={cn("flex min-w-0 flex-col gap-3.5", fillHeight && "lg:h-full lg:min-h-0 lg:shrink-0")}
  >
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
     <Typography id={headingId} as="h2" variant="sectionTitle" weight="bold">
      {tHub("wordsTitle")}
     </Typography>
     <Typography
      as="span"
      variant="bodySmall"
      tone="muted"
      aria-live="polite"
      className="min-w-0 tabular-nums"
     >
      {summary}
     </Typography>
    </div>
    {action}
   </div>
   <div
    hidden={isExternalOpen}
    className={cn(
     "min-w-0 flex-col gap-3.5",
     !isExternalOpen && "flex",
     fillHeight && "lg:min-h-0 lg:flex-1",
    )}
   >
    {lessonChips.length > 1 || weakness.weak > 0 ? (
     <div
      role="group"
      aria-label={tHub("filterAria")}
      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5 *:shrink-0"
     >
      <Chip
       size="sm"
       variant={activeFilter === "all" ? "accent" : "outline"}
       pressed={activeFilter === "all"}
       onClick={() => selectFilter("all")}
      >
       {tHub("filterAll")}
      </Chip>
      {weakness.weak > 0 ? (
       <Chip
        size="sm"
        variant="warning"
        pressed={activeFilter === "weak"}
        onClick={() => selectFilter("weak")}
       >
        {tHub("filterWeak", { count: weakness.weak })}
       </Chip>
      ) : null}
      {weakness.hard > 0 ? (
       <Chip
        size="sm"
        variant="danger"
        pressed={activeFilter === "hard"}
        onClick={() => selectFilter("hard")}
       >
        {tHub("filterHard", { count: weakness.hard })}
       </Chip>
      ) : null}
      {lessonChips.length > 1 ? (
       <span aria-hidden="true" className="h-5 w-px shrink-0 bg-border-subtle" />
      ) : null}
      {lessonChips.length > 1
       ? lessonChips.map((chip) => (
          <Chip
           key={chip.lessonId}
           size="sm"
           variant={activeFilter === `lesson:${chip.lessonId}` ? "accent" : "outline"}
           pressed={activeFilter === `lesson:${chip.lessonId}`}
           onClick={() => selectFilter(`lesson:${chip.lessonId}`)}
          >
           {chip.label}
          </Chip>
         ))
       : null}
     </div>
    ) : null}

    {vocabItems.length === 0 ? (
     <Card variant="subtle" padding="md">
      <Typography variant="bodySmall" tone="muted">
       {tHub("emptySelection")}
      </Typography>
     </Card>
    ) : (
     <>
      <Card variant="subtle" padding="sm">
       <VocabularyListToolbar
        totalCount={vocabItems.length}
        resultCount={matches.length}
        query={query}
        onQueryChange={(value) => {
         setQuery(value);
         setPage(1);
        }}
        actions={
         <>
          <SegmentedControl<RadicalCharacterView>
           value={view}
           items={[
            { key: "grid", label: tHub("grid"), icon: LayoutGrid },
            { key: "list", label: tHub("list"), icon: List },
           ]}
           onChange={setView}
           density="toolbar"
           iconOnlyOnMobile
           aria-label={tHub("viewAria")}
           className="w-auto"
          />
          {renderPager()}
         </>
        }
       />
      </Card>
      <div
       // A new page, filter or search starts from the first card.
       key={`${activeFilter}:${query}:${currentPage}`}
       className={cn(
        "grid min-w-0 content-start gap-3.5",
        fillHeight && "scrollbar-soft lg:min-h-0 lg:flex-1 lg:overflow-y-auto",
       )}
      >
       {matches.length === 0 ? (
        <VocabularyNoResults query={query} />
       ) : (
        <VocabularyWordSheetProvider words={matches.map((item) => item.hanzi)}>
         {view === "grid" ? (
          <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
           {pageItems.map((item) => (
            <VocabHubWordCard
             key={item.runtimeId}
             item={item}
             lessonLabel={lessonLabels.get(item.lessonId ?? "") ?? ""}
             isWeak={isWeakVocabEntry(vocabWeaknessEntry(weaknessMap, item.hanzi))}
            />
           ))}
          </div>
         ) : (
          <div className="grid min-w-0 gap-2">
           {pageItems.map((item) => (
            <VocabHubWordRow
             key={item.runtimeId}
             item={item}
             lessonLabel={lessonLabels.get(item.lessonId ?? "") ?? ""}
             isWeak={isWeakVocabEntry(vocabWeaknessEntry(weaknessMap, item.hanzi))}
            />
           ))}
          </div>
         )}
        </VocabularyWordSheetProvider>
       )}
       {pageCount > 1 && matches.length > 0 ? (
        <div className="flex justify-end pt-1">{renderPager()}</div>
       ) : null}
      </div>
     </>
    )}
   </div>
   {isExternalOpen ? (
    <Card
     variant="default"
     padding="lg"
     className="flex flex-col items-center justify-center gap-3 text-center"
    >
     <IconTile size="lg" tone="accent" className="mx-auto">
      <PictureInPicture2 />
     </IconTile>
     <div className="grid gap-1">
      <Typography variant="sectionTitle" weight="black">
       {t("vocabReview.pipActiveTitle")}
      </Typography>
      <Typography variant="bodySmall" tone="muted" className="max-w-md">
       {t("vocabReview.pipActiveDescription")}
      </Typography>
     </div>
     <Button type="button" variant="outline" size="compact" onClick={onReturnFromExternal}>
      {t("vocabReview.pipReturn")}
     </Button>
    </Card>
   ) : null}
  </div>
 );
}

/**
 * One word card in the 3-column grid: source & utility actions on top, prominent Hanzi with
 * speaker, accent pinyin + Hán-Việt, clear meaning, and a balanced contextual example below.
 */
function VocabHubWordCard({
 item,
 lessonLabel,
 isWeak,
}: {
 item: HanziHomeVocabItem;
 lessonLabel: string;
 isWeak: boolean;
}) {
 const t = useTranslations("BusinessChinese.vocabHub.workspace");
 const example = item.examples[0];
 const meaning = getVocabDisplayMeaning(item);
 const hanviet = item.meaning.hanviet?.trim() ?? "";
 const isLongWord = Array.from(item.hanzi.trim()).length > LONG_WORD_LENGTH;

 return (
  <Card variant="vocabulary" padding="md" className="flex h-full min-w-0 flex-col gap-2">
   <div className="flex min-w-0 items-center justify-between gap-2">
    <div className="flex min-w-0 items-center gap-1.5">
     <Typography as="span" variant="bodySmall" tone="muted" clamp="one">
      {lessonLabel}
     </Typography>
     {isWeak ? (
      <Badge variant="danger" size="sm" casing="natural" title={t("weakTagTitle")}>
       {t("weakTag")}
      </Badge>
     ) : null}
    </div>
    <div className="flex shrink-0 items-center gap-0.5">
     <WordOccurrencesHint hanzi={item.hanzi} />
     <CharacterNoteHint text={item.hanzi} />
     <VocabVaultToggleButton
      hanzi={item.hanzi}
      pinyin={item.pinyin}
      meaning={meaning || item.hanzi}
      hanviet={hanviet}
      category={item.pos.raw_vi}
     />
    </div>
   </div>

   <div className="grid min-w-0 gap-1">
    <div className="flex min-w-0 items-center gap-1.5">
     <HanziText
      as="span"
      size={isLongWord ? "card" : "review"}
      weight="black"
      leading="none"
      wrapping="breakWords"
     >
      <VocabularyWordLink hanzi={item.hanzi}>{item.hanzi}</VocabularyWordLink>
     </HanziText>
     <MandarinSpeakButton text={item.hanzi} />
    </div>
    {item.pinyin || hanviet ? (
     <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      {item.pinyin ? (
       <PinyinText as="span" tone="accent" weight="bold">
        {item.pinyin}
       </PinyinText>
      ) : null}
      {hanviet ? (
       <StudyInstructionText as="span" variant="bodySmall" tone="purple" transform="uppercase">
        {hanviet}
       </StudyInstructionText>
      ) : null}
     </div>
    ) : null}
    {meaning ? (
     <StudyInstructionText variant="body" tone="default" weight="semibold" wrapping="preWrap">
      {meaning}
     </StudyInstructionText>
    ) : null}
   </div>

   {example ? (
    <div className="mt-auto grid min-w-0 gap-1 border-t border-border-subtle pt-2.5">
     {example.source_ref && example.source_ref !== lessonLabel ? (
      <Typography as="p" variant="bodySmall" tone="muted" clamp="one">
       {example.source_ref}
      </Typography>
     ) : null}
     <HanziText as="p" size="small" leading="relaxed" wrapping="preWrap">
      <ContextualHanzi text={example.zh} pinyin={example.pinyin} keyword={item.hanzi} />
     </HanziText>
     {example.vi ? (
      <TranslationText variant="bodySmall" tone="muted" clamp="two" title={example.vi}>
       {example.vi}
      </TranslationText>
     ) : null}
    </div>
   ) : null}
  </Card>
 );
}

/** Compact horizontal row for List view: scan headword, meaning, and example side by side. */
function VocabHubWordRow({
 item,
 lessonLabel,
 isWeak,
}: {
 item: HanziHomeVocabItem;
 lessonLabel: string;
 isWeak: boolean;
}) {
 const t = useTranslations("BusinessChinese.vocabHub.workspace");
 const example = item.examples[0];
 const meaning = getVocabDisplayMeaning(item);
 const hanviet = item.meaning.hanviet?.trim() ?? "";

 return (
  <Card variant="vocabulary" padding="sm" className="min-w-0">
   <div className="grid min-w-0 gap-2.5 md:grid-cols-[minmax(11rem,14rem)_minmax(0,1fr)_auto] md:items-start">
    <div className="grid min-w-0 gap-0.5">
     <div className="flex min-w-0 items-center gap-1">
      <HanziText as="span" size="card" weight="black" leading="none" wrapping="breakWords">
       <VocabularyWordLink hanzi={item.hanzi}>{item.hanzi}</VocabularyWordLink>
      </HanziText>
      <MandarinSpeakButton text={item.hanzi} />
     </div>
     <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      {item.pinyin ? (
       <PinyinText as="span" tone="accent" weight="bold">
        {item.pinyin}
       </PinyinText>
      ) : null}
      {hanviet ? (
       <StudyInstructionText as="span" variant="bodySmall" tone="purple" transform="uppercase">
        {hanviet}
       </StudyInstructionText>
      ) : null}
     </div>
    </div>

    <div className="grid min-w-0 gap-1">
     {meaning ? (
      <StudyInstructionText variant="body" tone="default" weight="semibold" wrapping="preWrap">
       {meaning}
      </StudyInstructionText>
     ) : null}
     {example ? (
      <div className="grid min-w-0 gap-0.5">
       <HanziText as="p" size="small" leading="relaxed" wrapping="preWrap">
        <ContextualHanzi text={example.zh} pinyin={example.pinyin} keyword={item.hanzi} />
       </HanziText>
       {example.vi ? (
        <TranslationText variant="bodySmall" tone="muted" clamp="one" title={example.vi}>
         {example.vi}
        </TranslationText>
       ) : null}
      </div>
     ) : null}
    </div>

    <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 md:flex-col md:items-end">
     <div className="flex items-center gap-1.5">
      {isWeak ? (
       <Badge variant="danger" size="sm" casing="natural" title={t("weakTagTitle")}>
        {t("weakTag")}
       </Badge>
      ) : null}
      <Typography as="span" variant="bodySmall" tone="muted" clamp="one">
       {lessonLabel}
      </Typography>
     </div>
     <div className="flex items-center gap-0.5">
      <WordOccurrencesHint hanzi={item.hanzi} />
      <CharacterNoteHint text={item.hanzi} />
      <VocabVaultToggleButton
       hanzi={item.hanzi}
       pinyin={item.pinyin}
       meaning={meaning || item.hanzi}
       hanviet={hanviet}
       category={item.pos.raw_vi}
      />
     </div>
    </div>
   </div>
  </Card>
 );
}
