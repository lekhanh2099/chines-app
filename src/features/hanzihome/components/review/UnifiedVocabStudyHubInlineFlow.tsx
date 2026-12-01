"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, PictureInPicture2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import {
 HanziText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { VocabularyCardList } from "@/features/hanzihome/components/lesson-overview/overview/VocabularyCardList";
import { VocabPreviewRow } from "@/features/hanzihome/components/lesson-overview/overview/VocabPreviewRow";
import { matchesVocabularyQuery } from "@/features/hanzihome/components/lesson-overview/overview/vocabulary-search";
import { renderHighlightedVocabText } from "@/features/hanzihome/components/vocab-detail/renderHighlightedVocabText";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import type { useVocabStudyHubDeck } from "./useVocabStudyHubDeck";

type VocabStudyHubDeck = ReturnType<typeof useVocabStudyHubDeck>;

const pageSize = 12;

/** Browses the active deck on the page and preserves the current view while PiP is open. */
export function UnifiedVocabStudyHubInlineFlow({
 isExternalOpen,
 activeBundle,
 onReturnFromExternal,
}: {
 isExternalOpen: boolean;
 activeBundle: VocabStudyHubDeck["activeBundle"];
 onReturnFromExternal: () => void;
}) {
 const t = useTranslations("BusinessChinese");
 const tPager = useTranslations("Inspector.store");
 const [query, setQuery] = useState("");
 const [page, setPage] = useState(1);
 const { vocabItems } = activeBundle;
 const matches = vocabItems.filter((item) =>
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

 return (
  <div className="min-w-0">
   <div hidden={isExternalOpen}>
    <VocabularyCardList
     totalCount={vocabItems.length}
     resultCount={matches.length}
     query={query}
     onQueryChange={(value) => {
      setQuery(value);
      setPage(1);
     }}
     actions={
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
         className="tabular-nums"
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
      ) : null
     }
    >
     {matches.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((item) => {
      const example = item.examples[0];
      return (
       <VocabPreviewRow
        key={item.runtimeId}
        hanzi={item.hanzi}
        pinyin={item.pinyin}
        hanviet={item.meaning.hanviet}
        category={item.pos.raw_vi}
        meaning={getVocabDisplayMeaning(item)}
       >
        {example ? (
         <Card variant="default" padding="sm" className="grid min-w-0 gap-1">
          <div className="flex min-w-0 items-center justify-between gap-2">
           <Typography variant="bodySmall" tone="muted">
            {example.source_ref || t("content.examples")}
           </Typography>
           <MandarinSpeakButton text={example.zh} />
          </div>
          <HanziText as="p" size="inherit" variant="cardTitle" leading="relaxed" wrapping="preWrap">
           {renderHighlightedVocabText(example.zh, item.hanzi)}
          </HanziText>
          {example.vi ? <TranslationText variant="body">{example.vi}</TranslationText> : null}
         </Card>
        ) : null}
       </VocabPreviewRow>
      );
     })}
    </VocabularyCardList>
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
