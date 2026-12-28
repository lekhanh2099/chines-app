import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import {
 getCourseTextbookCatalog,
 getTextbookCatalog,
 isListeningSkillBookKey,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { fetchTextbookLesson } from "@/features/hanzihome/static-json/textbook-lesson-client";
import { textbookLessonToReviewLesson } from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import { adaptAllLessonExercises } from "@/features/hanzihome/components/practice/universal-exercise-adapter";
import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import {
 editTextbookLesson,
 type WordEdits,
} from "@/features/hanzihome/vocabulary-index/learner-words";
import { wordPinyinKey } from "@/features/hanzihome/vocabulary-index/word-key";
import { extractTextbookDictationSections } from "@/features/hanzihome/practice/textbook-dictation-texts";
import { adaptTextbookGrammarToPip, type PipGrammarPoint } from "./pip-grammar-adapter";
import { buildExercisesFromVocabItems, dictationSourcesToPipItems } from "./vocab-hub-custom";

export type BookmarkedLessonEntry = {
 readonly id: string;
 readonly bookKey: TextbookLesson["bookKey"];
 readonly bookLabel: string;
 readonly number: number;
 readonly title: string;
 readonly vocabCount: number;
};

export type BookmarkedTextbookGroup = {
 readonly bookKey: TextbookLesson["bookKey"];
 readonly bookLabel: string;
 readonly lessons: readonly BookmarkedLessonEntry[];
 readonly totalVocabCount: number;
};

export type StudyBundle = {
 readonly title: string;
 readonly vocabItems: readonly HanziHomeVocabItem[];
 readonly sentenceDictationItems: readonly HanziHomeVocabItem[];
 readonly grammarItems: readonly PipGrammarPoint[];
 readonly practiceItems: readonly UniversalExerciseItem[];
};

export function getBookmarkedTextbookGroups(
 bookmarkedLessonIds: readonly string[],
): BookmarkedTextbookGroup[] {
 const bookmarkedSet = new Set(bookmarkedLessonIds);
 return buildTextbookGroups((lesson) => bookmarkedSet.has(lesson.id));
}

/**
 * Every lesson of the textbooks shown in the library (Hán thương mại 2 stays
 * hidden), grouped by book, for the PiP "any lesson" picker. Summaries only.
 */
export function getSelectableTextbookGroups(): BookmarkedTextbookGroup[] {
 return buildTextbookGroups(
  (lesson) => lesson.bookKey !== "tm2" && !isListeningSkillBookKey(lesson.bookKey),
 );
}

function buildTextbookGroups(
 includeLesson: (
  lesson: ReturnType<typeof getTextbookCatalog>[number]["lessons"][number],
 ) => boolean,
): BookmarkedTextbookGroup[] {
 const catalog = [...getCourseTextbookCatalog(), ...getTextbookCatalog()];
 const groups: BookmarkedTextbookGroup[] = [];

 for (const book of catalog) {
  const matchedLessons: BookmarkedLessonEntry[] = book.lessons
   .filter(includeLesson)
   .map((lesson) => ({
    id: lesson.id,
    bookKey: lesson.bookKey,
    bookLabel: book.label,
    number: lesson.number,
    title: lesson.title,
    vocabCount: lesson.vocabCount,
   }));

  if (matchedLessons.length > 0) {
   const totalVocabCount = matchedLessons.reduce((sum, l) => sum + l.vocabCount, 0);
   groups.push({
    bookKey: book.key,
    bookLabel: book.label,
    lessons: matchedLessons,
    totalVocabCount,
   });
  }
 }

 return groups;
}

export async function buildStudyBundleFromBookmarkedLessons(
 selectedLessonEntries: readonly BookmarkedLessonEntry[],
 edits: WordEdits,
): Promise<StudyBundle> {
 // Lesson content is not bundled with the client; each lesson is loaded on demand.
 const lessons = await Promise.all(
  selectedLessonEntries.map(async (entry) =>
   editTextbookLesson(await fetchTextbookLesson(entry.bookKey, entry.number), edits),
  ),
 );
 const vocabItems: HanziHomeVocabItem[] = [];
 const sentenceDictationItems: HanziHomeVocabItem[] = [];
 const grammarItems: PipGrammarPoint[] = [];
 const practiceItems: UniversalExerciseItem[] = [];
 const seenVocabKeys = new Set<string>();

 for (const [index, entry] of selectedLessonEntries.entries()) {
  const fullLesson = lessons[index];
  if (!fullLesson) continue;

  const reviewLesson = textbookLessonToReviewLesson(fullLesson);
  for (const word of reviewLesson.vocab) {
   const uniqueKey =
    entry.bookKey === "nhip-cau" || entry.bookKey === "tm3"
     ? JSON.stringify([
        word.hanzi,
        wordPinyinKey(word.hanzi, word.pinyin),
        getVocabDisplayMeaning(word).trim().normalize("NFC").toLowerCase(),
       ])
     : `${entry.id}:${word.id}`;
   if (seenVocabKeys.has(uniqueKey)) continue;
   seenVocabKeys.add(uniqueKey);
   vocabItems.push(word);
  }

  sentenceDictationItems.push(
   ...dictationSourcesToPipItems(extractTextbookDictationSections(fullLesson)),
  );

  const lessonGrammar = adaptTextbookGrammarToPip(fullLesson.sections);
  grammarItems.push(...lessonGrammar);

  const lessonExercises = adaptAllLessonExercises(fullLesson);
  practiceItems.push(...lessonExercises);
 }

 const fallbackExercises =
  practiceItems.length > 0 ? practiceItems : buildExercisesFromVocabItems(vocabItems);

 const title =
  selectedLessonEntries.length === 1
   ? `${selectedLessonEntries[0]?.bookLabel ?? "Giáo trình"} · ${selectedLessonEntries[0]?.title ?? ""}`
   : `Ôn tập ${selectedLessonEntries.length} bài đã đánh dấu`;

 return {
  title,
  vocabItems,
  sentenceDictationItems,
  grammarItems,
  practiceItems: fallbackExercises,
 };
}
