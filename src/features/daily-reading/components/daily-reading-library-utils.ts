import type { ComponentProps } from "react";
import type { z } from "zod";

import type { Badge } from "@/components/ui/display/badge";
import { matchesVocabularyQuery } from "@/features/hanzihome/components/lesson-overview/overview/vocabulary-search";
import { splitChineseSentences } from "@/features/hanzihome/practice/textbook-dictation-texts";
import {
 translationSegmentSchema,
 type DictationSource,
 type TranslationSegment,
} from "@/features/hanzihome/practice/translation-practice";
import {
 analyzeContextualPronunciation,
 formatContextualReadingPinyin,
} from "@/features/hanzihome/pronunciation/contextual-pronunciation";
import type { ReaderDocumentModel } from "@/features/reader/model/reader-document.types";
import type {
 DailyReading,
 DailyReadingTopic,
 dailyReadingVocabularyDataSchema,
} from "@/features/daily-reading/model/daily-reading.schemas";
import { getDailyReadingLearningSummary } from "@/features/daily-reading/model/daily-reading-view-model";

export type LibraryView = "articles" | "activity";
export type DailyReadingTab =
 | "reader"
 | "notes"
 | "support"
 | "questions"
 | "vocabulary"
 | "review"
 | "grammar"
 | "source";
type DailyReadingTabTranslationKey =
 | "tabs.reader"
 | "tabs.notes"
 | "detail.supportTab"
 | "tabs.questions"
 | "tabs.vocabulary"
 | "tabs.review"
 | "tabs.grammar"
 | "tabs.source";

export type DailyReadingVocabularyItem = z.output<
 typeof dailyReadingVocabularyDataSchema
>["items"][number];

export const fallbackTabs: readonly DailyReadingTab[] = ["reader", "notes", "support", "source"];
const contextualPronunciationMaximumCharacters = 2_000;

export const emptyReaderDocument: ReaderDocumentModel = {
 id: "empty",
 language: "zh-CN",
 source: {
  kind: "article",
  sourceId: "empty",
  href: "",
  label: "",
 },
 sections: [],
 segments: [],
 metadata: [],
 capabilities: ["pinyin", "translation"],
};

type TopicTranslationKey =
 | "generated.topic.culture"
 | "generated.topic.education"
 | "generated.topic.history"
 | "generated.topic.language"
 | "generated.topic.science"
 | "generated.topic.society"
 | "generated.topic.travel"
 | "generated.topic.environment"
 | "generated.topic.health";

export function getTopicTranslationKey(topic: DailyReadingTopic): TopicTranslationKey {
 switch (topic) {
  case "culture":
   return "generated.topic.culture";
  case "education":
   return "generated.topic.education";
  case "history":
   return "generated.topic.history";
  case "language":
   return "generated.topic.language";
  case "science":
   return "generated.topic.science";
  case "society":
   return "generated.topic.society";
  case "travel":
   return "generated.topic.travel";
  case "environment":
   return "generated.topic.environment";
  case "health":
   return "generated.topic.health";
 }
}

export function findDailyReading(items: readonly DailyReading[], id: string) {
 return items.find((item) => item.id === id) ?? null;
}

export function availableTabs(reading: DailyReading): readonly DailyReadingTab[] {
 const tabs: DailyReadingTab[] = ["reader", "notes", "support"];
 if (reading.enrichment.vocabulary.status === "ready") tabs.push("vocabulary");
 if (
  reading.article.paragraphs.length > 0 ||
  reading.enrichment.vocabulary.status === "ready" ||
  reading.enrichment.translation.status === "ready"
 ) {
  tabs.push("review");
 }
 if (reading.enrichment.grammar.status === "ready") tabs.push("grammar");
 if (reading.enrichment.questions.status === "ready") tabs.push("questions");
 tabs.push("source");
 return tabs;
}

export function tabLabelKey(tab: DailyReadingTab): DailyReadingTabTranslationKey {
 switch (tab) {
  case "reader":
   return "tabs.reader";
  case "notes":
   return "tabs.notes";
  case "support":
   return "detail.supportTab";
  case "questions":
   return "tabs.questions";
  case "vocabulary":
   return "tabs.vocabulary";
  case "review":
   return "tabs.review";
  case "grammar":
   return "tabs.grammar";
  case "source":
   return "tabs.source";
 }
}

export function dailyReadingTranslationSegments(reading: DailyReading): TranslationSegment[] {
 if (reading.enrichment.translation.status !== "ready") return [];
 const translatedById = new Map(
  reading.enrichment.translation.data.paragraphs.map((item) => [item.paragraphId, item.vi]),
 );
 const segments: TranslationSegment[] = [];
 let order = 1;
 for (const paragraph of reading.article.paragraphs) {
  const zh = paragraph.zh.trim();
  const vi = (translatedById.get(paragraph.id) ?? "").trim();
  if (!zh || !vi) continue;
  const analysis = analyzeDailyReadingText(zh);
  segments.push(
   translationSegmentSchema.parse({
    id: paragraph.id,
    order: order++,
    sourceLabel: reading.article.titleZh,
    zh,
    pinyin: analysis ? formatContextualReadingPinyin(analysis) : "",
    vi,
   }),
  );
 }
 return segments;
}

export function dailyReadingDictationSources(reading: DailyReading): DictationSource[] {
 const translatedById =
  reading.enrichment.translation.status === "ready"
   ? new Map(
      reading.enrichment.translation.data.paragraphs.map((item) => [item.paragraphId, item.vi]),
     )
   : new Map<string, string>();
 const entries: DictationSource["entries"] = [];
 for (const paragraph of reading.article.paragraphs) {
  const zh = paragraph.zh.trim();
  if (!zh) continue;
  const vi = (translatedById.get(paragraph.id) ?? "").trim();
  const sentences = splitChineseSentences(zh);
  for (const [index, sentence] of sentences.entries()) {
   const trimmed = sentence.trim();
   if (!trimmed) continue;
   const analysis = analyzeDailyReadingText(trimmed);
   entries.push({
    id: sentences.length <= 1 ? paragraph.id : `${paragraph.id}:sentence-${index + 1}`,
    zh: trimmed,
    pinyin: analysis ? formatContextualReadingPinyin(analysis) : "",
    vi: index === 0 ? vi : "",
   });
  }
 }
 if (entries.length === 0) return [];
 return [
  {
   id: `article:${reading.id}`,
   label: reading.article.titleZh,
   entries,
  },
 ];
}

export function analyzeDailyReadingText(text: string) {
 if (text.length === 0 || text.length > contextualPronunciationMaximumCharacters) return null;
 try {
  return analyzeContextualPronunciation({ text });
 } catch {
  return null;
 }
}

export function learningStatusVariant(
 reading: DailyReading,
): ComponentProps<typeof Badge>["variant"] {
 const summary = getDailyReadingLearningSummary(reading);
 if (summary.complete) return "success";
 if (summary.running) return "info";
 if (summary.attention) return "warning";
 return "default";
}

export function filterDailyReadingArticles(
 items: readonly DailyReading[],
 searchQuery: string,
): readonly DailyReading[] {
 if (!searchQuery.trim()) return items;
 const q = searchQuery.trim().toLowerCase();
 return items.filter((reading) => {
  const titleZh = reading.article.titleZh.toLowerCase();
  const publisher = reading.source.publisher.toLowerCase();
  const titleVi =
   reading.enrichment.translation.status === "ready"
    ? reading.enrichment.translation.data.titleVi.toLowerCase()
    : "";
  return titleZh.includes(q) || publisher.includes(q) || titleVi.includes(q);
 });
}

export function filterDailyReadingVocabItems(
 vocabItems: readonly DailyReadingVocabularyItem[],
 searchQuery: string,
): readonly DailyReadingVocabularyItem[] {
 if (!searchQuery.trim()) return vocabItems;
 return vocabItems.filter((item) =>
  matchesVocabularyQuery(searchQuery, [
   item.hanzi,
   item.meaningVi,
   item.categoryVi,
   item.meaningInContextVi,
  ]),
 );
}
