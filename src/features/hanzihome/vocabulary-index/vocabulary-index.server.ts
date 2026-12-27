import "server-only";

import { lessonWordExamples } from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import { radicalCharacterHref } from "@/features/hanzihome/radical-characters/radical-character-forms";
import { radicalCharactersContentSchema } from "@/features/hanzihome/radical-characters/radical-characters.schemas";
import { buildTextbookHref } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { hanzihomeContentRepository } from "@/features/hanzihome/repositories/hanzihome-content-repository";
import type { AggregateResourceItem } from "@/features/hanzihome/repositories/hanzihome-content-resources";
import { listSpeakingDrillVocabulary } from "@/features/hanzihome/speaking-drills/speaking-drills-content.server";
import { speakingDrillsHref } from "@/features/hanzihome/speaking-drills/speaking-drills-utils";
import {
 courseBookKeySchema,
 getTextbookCatalog,
 getTextbookLesson,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";
import { getItWebVocabCorpus } from "@/features/hanzihome/static-json/it-web-vocab-static-content";
import radicalCharacters from "@/features/hanzihome/static-json/radical-characters.json";
import { getPublishedStudioAggregateItems } from "@/features/hanzihome/static-json/studio-published-content.server";

import {
 buildVocabularySearchIndex,
 buildVocabularyWordCharacters,
 combineVocabularyEntries,
 mergeVocabularyRecords,
 paginateVocabularyEntries,
 searchVocabularyIndex,
 type VocabularyEntry,
 type VocabularyExample,
 type VocabularyRecord,
 type VocabularySearchIndex,
 type VocabularyWord,
} from "./vocabulary-index";

const allLessons = { courseId: "", bookId: "", lessonId: "", q: "" };

/** Course vocabulary lives in the database; its lessons are the converted course books. */
function courseVocabularyHref(bookId: string, lessonNumber: number) {
 const bookKey = courseBookKeySchema.safeParse(bookId);
 return bookKey.success ? buildTextbookHref(bookKey.data, lessonNumber, "vocab") : "/hanzihome";
}

function courseRecords(items: readonly AggregateResourceItem[]): VocabularyRecord[] {
 return items.flatMap((item) =>
  "word" in item
   ? [
      {
       hanzi: item.word,
       pinyin: item.pinyin,
       hanViet: item.hanViet,
       meaning: item.meaning,
       pos: item.pos?.vi || item.pos?.zh || "",
       source: {
        label: item.lessonTitle,
        href: courseVocabularyHref(item.bookId, item.lessonNumber),
       },
      },
     ]
   : [],
 );
}

function itVocabularySource(groupLabel: string) {
 return { label: `${getItWebVocabCorpus().meta.title} · ${groupLabel}`, href: "/" };
}

function bundledRecords(): VocabularyRecord[] {
 const textbooks = getTextbookCatalog().flatMap((book) =>
  book.lessons.flatMap((summary) =>
   (getTextbookLesson(summary.bookKey, summary.number)?.vocab ?? []).map((word) => ({
    hanzi: word.hanzi,
    pinyin: word.pinyin,
    hanViet: word.hanviet,
    meaning: word.meaning,
    pos: word.pos,
    source: {
     label: `${book.label} · ${summary.title}`,
     href: buildTextbookHref(summary.bookKey, summary.number),
    },
   })),
  ),
 );
 const itCorpus = getItWebVocabCorpus();
 const itVocabulary = itCorpus.groups.flatMap((group) =>
  group.items.map((word) => ({
   hanzi: word.hanzi,
   pinyin: word.pinyin,
   hanViet: "",
   meaning: word.meaning,
   pos: "",
   source: itVocabularySource(group.label),
  })),
 );
 const speakingDrills = listSpeakingDrillVocabulary().map((word) => ({
  hanzi: word.hanzi,
  pinyin: word.pinyin,
  hanViet: "",
  meaning: word.vi,
  pos: "",
  source: {
   label: `${word.bookName} · 第${word.lessonNo}课`,
   href: speakingDrillsHref(word.topicId),
  },
 }));
 const explainedCharacters = radicalCharactersContentSchema
  .parse(radicalCharacters)
  .radicals.flatMap((set) =>
   set.groups.flatMap((group) =>
    group.characters.map((character) => ({
     hanzi: character.hanzi,
     pinyin: character.pinyin,
     hanViet: character.hanViet,
     meaning: character.explanation,
     pos: "",
     source: {
      label: `${set.radical} · ${set.hanViet}`,
      href: radicalCharacterHref(character.hanzi),
     },
    })),
   ),
  );
 return [
  ...textbooks,
  ...courseRecords(getPublishedStudioAggregateItems({ kind: "vocab", filters: allLessons })),
  ...itVocabulary,
  ...speakingDrills,
  ...explainedCharacters,
 ];
}

const bundledEntries: VocabularyEntry[][] = [];
const bundledIndexes: VocabularySearchIndex[] = [];
const courseIndexes = new Map<string, { revision: string; index: VocabularySearchIndex }>();
const maxCachedOwners = 20;

/**
 * Course vocabulary is editable, so the store must show an edit as soon as the
 * lesson does. Each request asks only for the content revision; the full
 * vocabulary is read and indexed again when that revision changes.
 */
async function searchIndexFor(ownerId: string): Promise<VocabularySearchIndex> {
 if (bundledEntries.length === 0) bundledEntries.push(mergeVocabularyRecords(bundledRecords()));
 const [bundled] = bundledEntries;
 if (!ownerId) {
  if (bundledIndexes.length === 0) bundledIndexes.push(buildVocabularySearchIndex(bundled));
  const [index] = bundledIndexes;
  return index;
 }
 const revision = await hanzihomeContentRepository.getAggregateVocabRevision();
 const cached = courseIndexes.get(ownerId);
 if (cached?.revision === revision) return cached.index;
 const courseEntries = mergeVocabularyRecords(
  courseRecords(
   await hanzihomeContentRepository.getAggregateItems({ kind: "vocab", filters: allLessons }),
  ),
 );
 const index = buildVocabularySearchIndex(combineVocabularyEntries(courseEntries, bundled));
 if (courseIndexes.size >= maxCachedOwners) courseIndexes.clear();
 courseIndexes.set(ownerId, { revision, index });
 return index;
}

/**
 * One page of the unified vocabulary store. `ownerId` adds the signed-in learner's
 * course vocabulary; an empty owner searches bundled content only.
 */
export async function getVocabularyPage({
 ownerId,
 query,
 page,
}: {
 ownerId: string;
 query: string;
 page: number;
}) {
 const index = await searchIndexFor(ownerId);
 return {
  ...paginateVocabularyEntries(searchVocabularyIndex(index, query), page),
  storeTotal: index.length,
 };
}

/** Written forms the learner meets in more than one place across the whole store. */
export async function getReusedVocabularyWords({ ownerId }: { ownerId: string }) {
 const occurrenceCounts = new Map<string, number>();
 for (const { entry } of await searchIndexFor(ownerId)) {
  occurrenceCounts.set(
   entry.hanzi,
   (occurrenceCounts.get(entry.hanzi) ?? 0) + entry.occurrences.length,
  );
 }
 return [...occurrenceCounts].filter(([, count]) => count > 1).map(([hanzi]) => hanzi);
}

/** The textbook lesson behind each lesson link of the store, by link without its tab. */
const lessonsByHref: Map<string, TextbookLesson>[] = [];

async function textbookLessonsByHref() {
 if (lessonsByHref.length === 0) {
  // The course books are several megabytes: only opening a word needs their sentences.
  const { getCourseTextbookBooks } =
   await import("@/features/hanzihome/static-json/course-textbooks.server");
  const bundled = getTextbookCatalog().flatMap((book) =>
   book.lessons.flatMap((summary) => getTextbookLesson(summary.bookKey, summary.number) ?? []),
  );
  const courses = getCourseTextbookBooks().flatMap((book) => book.lessons);
  lessonsByHref.push(
   new Map(
    [...bundled, ...courses].map((lesson) => [
     buildTextbookHref(lesson.bookKey, lesson.number),
     lesson,
    ]),
   ),
  );
 }
 const [lessons] = lessonsByHref;
 return lessons;
}

function itVocabularyExamples(hanzi: string, sourceLabel: string): VocabularyExample[] {
 const group = getItWebVocabCorpus().groups.find(
  (candidate) => itVocabularySource(candidate.label).label === sourceLabel,
 );
 const examples = group?.items.find((word) => word.hanzi === hanzi)?.examples ?? [];
 return examples.slice(0, 1).map(({ zh, vi }) => ({ zh, vi }));
}

/** Everything the store knows of one written form; no entries when the word is not in the store. */
export async function getVocabularyWord({
 ownerId,
 hanzi,
}: {
 ownerId: string;
 hanzi: string;
}): Promise<VocabularyWord> {
 const index = await searchIndexFor(ownerId);
 const entries = index.filter((item) => item.entry.hanzi === hanzi).map((item) => item.entry);
 if (entries.length === 0) return { entries: [], characters: [] };
 const lessons = await textbookLessonsByHref();
 return {
  entries: entries.map((entry) => ({
   ...entry,
   occurrences: entry.occurrences.map((occurrence) => {
    const [path = ""] = occurrence.source.href.split("?");
    const lesson = lessons.get(path);
    return {
     ...occurrence,
     examples: lesson
      ? lessonWordExamples(lesson, hanzi)
      : itVocabularyExamples(hanzi, occurrence.source.label),
    };
   }),
  })),
  characters: buildVocabularyWordCharacters(index, hanzi),
 };
}
