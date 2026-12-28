"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/display/badge";
import { Card } from "@/components/ui/layout/card";
import { Typography } from "@/components/ui/display/typography";
import { DetailHint } from "@/features/hanzihome/components/DetailHint";
import { HanziAwareText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";

import type { StoreListItem } from "./store-lists";
import { useVocabularyWordSheet } from "./vocabulary-word-sheet-context";
import { vocabularyWordHref } from "./vocabulary-index";
import { VocabularyWordLink } from "./VocabularyWordLink";
import { WordGist } from "./WordGist";

const previewOccurrenceCount = 4;

/** One word of the store: the gist on the card, every lesson meaning on hover, the whole word on click. */
export function VocabularyEntryCard({
 item: { entry, addedAt, isEdited },
}: {
 item: StoreListItem;
}) {
 const t = useTranslations("Inspector.store");
 const format = useFormatter();
 const [hintOpen, setHintOpen] = useState(false);
 const sheet = useVocabularyWordSheet();

 return (
  <Card variant="default" padding="md" className="h-full">
   <WordGist
    entry={entry}
    linkWord={(word) => (
     <VocabularyWordLink hanzi={entry.hanzi} aria-label={t("openWord", { hanzi: entry.hanzi })}>
      {word}
     </VocabularyWordLink>
    )}
    source={
     addedAt
      ? format.dateTime(new Date(addedAt), { day: "2-digit", month: "2-digit", year: "numeric" })
      : undefined
    }
    mark={
     addedAt ? (
      <Badge variant="accent" size="lg" casing="natural">
       {t("filters.added")}
      </Badge>
     ) : isEdited ? (
      <Badge variant="warning" size="lg" casing="natural">
       {t("edited")}
      </Badge>
     ) : null
    }
    actions={
     <>
      <DetailHint
       href={vocabularyWordHref(entry.hanzi)}
       label={t("hintAria", { hanzi: entry.hanzi })}
       open={hintOpen}
       onOpenChange={setHintOpen}
       onOpenDetail={sheet.isAvailable ? () => sheet.openWord(entry.hanzi) : undefined}
      >
       {entry.occurrences.slice(0, previewOccurrenceCount).map((occurrence) => (
        <div key={occurrence.id} className="grid gap-0.5">
         <Typography as="span" variant="bodySmall" tone="success">
          {occurrence.source.label}
         </Typography>
         <HanziAwareText text={occurrence.meaning} variant="bodySmall" tone="default" />
        </div>
       ))}
       <VocabularyWordLink
        hanzi={entry.hanzi}
        onOpened={() => setHintOpen(false)}
        className="flex items-center gap-1 text-sm font-bold text-primary"
       >
        {t("openWord", { hanzi: entry.hanzi })}
        <ArrowRight className="size-3.5" />
       </VocabularyWordLink>
      </DetailHint>
      <MandarinSpeakButton text={entry.hanzi} />
     </>
    }
   />
  </Card>
 );
}
