import "server-only";

import {
 collectTextbookLessonVocabulary,
 lessonWordExamples,
} from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import { radicalCharacterHref } from "@/features/hanzihome/radical-characters/radical-character-forms";
import {
 radicalCharactersContentSchema,
 type RadicalCharacter,
} from "@/features/hanzihome/radical-characters/radical-characters.schemas";
import { buildTextbookHref } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { listSpeakingDrillVocabulary } from "@/features/hanzihome/speaking-drills/speaking-drills-content.server";
import { speakingDrillsHref } from "@/features/hanzihome/speaking-drills/speaking-drills-utils";
import {
 getTextbookCatalog,
 getTextbookLesson,
 type PlacedWord,
 type StoreWord,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";
import { getCourseTextbookBooks } from "@/features/hanzihome/static-json/course-textbooks.server";
import { getItWebVocabCorpus } from "@/features/hanzihome/static-json/it-web-vocab.server";
import { storeWordsOfRow, wordsOfPlace } from "@/features/hanzihome/static-json/lesson-words";
import radicalCharacters from "@/features/hanzihome/static-json/radical-characters.json";
import { getPublishedStudioAggregateItems } from "@/features/hanzihome/static-json/studio-published-content.server";
import { getStoreWords } from "@/features/hanzihome/static-json/words-static-content";

import {
 buildVocabularyEntries,
 buildVocabularySearchIndex,
 buildVocabularyWordCharacters,
 paginateVocabulary,
 searchVocabularyIndex,
 type VocabularyEntry,
 type VocabularyExample,
 type VocabularyPlace,
 type VocabularySearchIndex,
 type VocabularySource,
 type VocabularyWord,
} from "./vocabulary-index";
import { wordPinyinKey } from "./word-key";

function placeOf(row: PlacedWord, pos: string, source: VocabularySource): VocabularyPlace {
 return {
  words: wordsOfPlace(row),
  occurrence: {
   id: row.id,
   wordId: row.wordId,
   meaning: row.meaning,
   pos,
   source,
   isCharacterNote: false,
  },
 };
}

/** Every lesson with the link the store shows for its words. The course books come first. */
function lessonSources(): { lesson: TextbookLesson; source: VocabularySource }[] {
 const courses = getCourseTextbookBooks().flatMap((book) =>
  book.lessons.map((lesson) => ({
   lesson,
   source: { label: lesson.title, href: buildTextbookHref(book.key, lesson.number, "vocab") },
  })),
 );
 const textbooks = getTextbookCatalog().flatMap((book) =>
  book.lessons.flatMap((summary) => {
   const lesson = getTextbookLesson(summary.bookKey, summary.number);
   const href = buildTextbookHref(summary.bookKey, summary.number);
   return lesson ? [{ lesson, source: { label: `${book.label} · ${summary.title}`, href } }] : [];
  }),
 );
 return [...courses, ...textbooks];
}

function itVocabularySource(groupLabel: string) {
 return { label: `${getItWebVocabCorpus().meta.title} · ${groupLabel}`, href: "/" };
}

/** The words of the Studio courses, which have no lesson page of their own. */
function studioPlaces(): VocabularyPlace[] {
 const filters = { courseId: "", bookId: "", lessonId: "", q: "" };
 const store = getStoreWords();
 return getPublishedStudioAggregateItems({ kind: "vocab", filters }).flatMap((item) =>
  "word" in item
   ? [
      {
       words: storeWordsOfRow({ word: item.wordId }, store),
       occurrence: {
        // The id of the row itself, as the reading documents name it, without its lesson.
        id: item.id.slice(`${item.lessonId}__`.length),
        wordId: item.wordId,
        meaning: item.meaning,
        pos: item.pos?.vi || item.pos?.zh || "",
        source: { label: item.lessonTitle, href: "/hanzihome" },
        isCharacterNote: false,
       },
      },
     ]
   : [],
 );
}

/** Every place that teaches a word. Books come first, so their meanings lead. */
function teachingPlaces(): VocabularyPlace[] {
 const lessons = lessonSources();
 const vocabulary = lessons.flatMap(({ lesson, source }) =>
  collectTextbookLessonVocabulary(lesson).map((word) => placeOf(word, word.pos, source)),
 );
 const itVocabulary = getItWebVocabCorpus().groups.flatMap((group) =>
  group.items.map((word) => placeOf(word, "", itVocabularySource(group.label))),
 );
 const speakingDrills = listSpeakingDrillVocabulary().map((word) =>
  placeOf(word, "", {
   label: `${word.bookName} · 第${word.lessonNo}课`,
   href: speakingDrillsHref(word.topicId),
  }),
 );
 const places = [...vocabulary, ...studioPlaces(), ...itVocabulary, ...speakingDrills];
 // The word lists inside texts and exercises mostly repeat what a lesson teaches, so they only
 // count for a word that has no other place.
 const taught = new Set(places.flatMap(({ words }) => words.map((word) => word.id)));
 const listedElsewhere = lessons.flatMap(({ lesson, source }) =>
  lesson.sections
   .flatMap((section) => section.blocks)
   .flatMap((block) => block.words ?? [])
   .filter((word) => wordsOfPlace(word).some(({ id }) => !taught.has(id)))
   .map((word) => placeOf(word, word.pos, source)),
 );
 return [...places, ...listedElsewhere];
}

/**
 * The word that a character note explains: the first one with a reading the note lists. A note that
 * lists several readings explains the character as such, so it joins any word written with it.
 */
function explainedWord(
 { hanzi, pinyin, hanViet }: RadicalCharacter,
 known: readonly StoreWord[],
): StoreWord {
 const readings = pinyin
  .split(/[/()]/u)
  .map((reading) => wordPinyinKey(hanzi, reading))
  .filter(Boolean);
 const listed = readings.flatMap(
  (reading) => known.find((word) => wordPinyinKey(hanzi, word.pinyin) === reading) ?? [],
 );
 const word = (readings.length > 1 ? [...listed, ...known] : listed).at(0);
 const id = known.length > 0 ? `${hanzi} ${readings.join("/")}` : hanzi;
 return word ?? { id, hanzi, traditional: "", pinyin, hanviet: hanViet };
}

/** The characters that the radical notes explain; most of them are no word of a lesson. */
function characterNotes(): VocabularyPlace[] {
 const words = Map.groupBy(getStoreWords().values(), (word) => word.hanzi);
 return radicalCharactersContentSchema.parse(radicalCharacters).radicals.flatMap((set) =>
  set.groups
   .flatMap((group) => group.characters)
   .map((character) => {
    const { hanzi, explanation } = character;
    const known = words.get(hanzi) ?? [];
    const word = explainedWord(character, known);
    if (!known.includes(word)) words.set(hanzi, [...known, word]);
    return {
     words: [word],
     occurrence: {
      id: `character-note-${set.radical}-${hanzi}`,
      wordId: word.id,
      meaning: explanation,
      pos: "",
      source: { label: `${set.radical} · ${set.hanViet}`, href: radicalCharacterHref(hanzi) },
      isCharacterNote: true,
     },
    };
   }),
 );
}

const searchIndexes: VocabularySearchIndex[] = [];

/** The store is the same for every learner and only changes with a deployment: built once. */
function searchIndex(): VocabularySearchIndex {
 if (searchIndexes.length === 0) {
  searchIndexes.push(
   buildVocabularySearchIndex(buildVocabularyEntries([...teachingPlaces(), ...characterNotes()])),
  );
 }
 const [index] = searchIndexes;
 return index;
}

/** One page of the unified vocabulary store. */
export function getVocabularyPage({ query, page }: { query: string; page: number }) {
 return paginateVocabulary(searchVocabularyIndex(searchIndex(), query), page);
}

/** Written forms the learner meets in more than one place across the whole store. */
export function getReusedVocabularyWords() {
 const occurrenceCounts = new Map<string, number>();
 for (const { entry } of searchIndex()) {
  occurrenceCounts.set(
   entry.hanzi,
   (occurrenceCounts.get(entry.hanzi) ?? 0) + entry.occurrences.length,
  );
 }
 return [...occurrenceCounts].filter(([, count]) => count > 1).map(([hanzi]) => hanzi);
}

/** The textbook lesson behind each lesson link of the store, by link without its tab. */
const lessonsByHref: Map<string, TextbookLesson>[] = [];

function textbookLessonsByHref() {
 if (lessonsByHref.length === 0) {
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

/** The words with the given ids and every reading of the given written forms. */
export function getVocabularyEntries({
 ids,
 forms,
}: {
 ids: readonly string[];
 forms: readonly string[];
}): VocabularyEntry[] {
 return searchIndex()
  .filter(({ entry }) => ids.includes(entry.id) || forms.includes(entry.hanzi))
  .map(({ entry }) => entry);
}

/** Every reading of one written form. */
function readingsOf(index: VocabularySearchIndex, hanzi: string): VocabularyEntry[] {
 return index.filter(({ entry }) => entry.hanzi === hanzi).map(({ entry }) => entry);
}

/**
 * Everything the store knows of one written form, or of each form when a lesson teaches several in
 * one row ("样子 / 样"). A word that is not in the store still gets its characters explained.
 */
export function getVocabularyWord(hanzi: string): VocabularyWord {
 const index = searchIndex();
 const readings = readingsOf(index, hanzi);
 const entries =
  readings.length > 0 ? readings : hanzi.split(" / ").flatMap((form) => readingsOf(index, form));
 const lessons = textbookLessonsByHref();
 return {
  entries: entries.map((entry) => ({
   ...entry,
   occurrences: entry.occurrences.map((occurrence) => {
    const [path = ""] = occurrence.source.href.split("?");
    const lesson = lessons.get(path);
    return {
     ...occurrence,
     examples: lesson
      ? lessonWordExamples(lesson, entry.hanzi)
      : itVocabularyExamples(entry.hanzi, occurrence.source.label),
    };
   }),
  })),
  characters: buildVocabularyWordCharacters(index, hanzi),
 };
}
