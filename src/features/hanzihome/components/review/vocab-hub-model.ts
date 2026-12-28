import {
 getItWebVocabItemsByFilter,
 type ItWebQuickPreset,
 type ItWebVocabCorpus,
} from "@/features/hanzihome/static-json/it-web-vocab";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import {
 editPlacedWord,
 type WordEdits,
} from "@/features/hanzihome/vocabulary-index/learner-words";
import type { BookmarkedTextbookGroup, StudyBundle } from "./vocab-hub-adapter";
import {
 buildExercisesFromVocabItems,
 customVocabListToHanziHomeVocabItems,
 OWN_WORDS_LABEL,
} from "./vocab-hub-custom";
import {
 isHardVocabEntry,
 isWeakVocabEntry,
 vocabWeaknessEntry,
 type VocabWeaknessMap,
} from "./vocab-weakness-store";

export type HubSourceMode = "it-quick" | "bookmarked-lessons" | "custom-vault" | "lessons";

export const IT_PRESET_ITEMS: readonly { key: ItWebQuickPreset; label: string }[] = [
 { key: "core20", label: "20 từ cốt lõi ngày đầu" },
 { key: "all", label: "Tất cả IT (~270 từ)" },
 { key: "band-1-3", label: "Nhóm 1–3 (Giao tiếp & Tiến độ)" },
 { key: "band-4-6", label: "Nhóm 4–6 (UI/FE/BE & Debug)" },
 { key: "band-7-9", label: "Nhóm 7–9 (Vận hành & Cụm câu)" },
];

export function parseSourceMode(value: string): HubSourceMode {
 if (
  value === "bookmarked-lessons" ||
  value === "it-quick" ||
  value === "custom-vault" ||
  value === "lessons"
 ) {
  return value;
 }
 return "bookmarked-lessons";
}

/** Resolves the bookmarked scope selector value ("all" | "book:<bookKey>" | "lesson:<lessonId>"). */
export function selectBookmarkedLessons(
 bookmarkedSelection: string,
 bookmarkedGroups: readonly BookmarkedTextbookGroup[],
 allBookmarkedLessons: BookmarkedTextbookGroup["lessons"],
): BookmarkedTextbookGroup["lessons"] {
 if (bookmarkedSelection === "all") return allBookmarkedLessons;
 if (bookmarkedSelection.startsWith("book:")) {
  const bookKey = bookmarkedSelection.slice("book:".length);
  const matchedGroup = bookmarkedGroups.find((g) => g.bookKey === bookKey);
  return matchedGroup ? matchedGroup.lessons : allBookmarkedLessons;
 }
 if (bookmarkedSelection.startsWith("lesson:")) {
  const lessonId = bookmarkedSelection.slice("lesson:".length);
  const matchedLesson = allBookmarkedLessons.find((l) => l.id === lessonId);
  return matchedLesson ? [matchedLesson] : allBookmarkedLessons;
 }
 return allBookmarkedLessons;
}

/** Builds the IT quick-study deck from the selector value ("preset:<key>" or "group:<id>"). */
export function buildItQuickBundle(
 itSelection: string,
 shippedCorpus: ItWebVocabCorpus,
 edits: WordEdits,
): StudyBundle {
 const itCorpus = {
  ...shippedCorpus,
  groups: shippedCorpus.groups.map((group) => ({
   ...group,
   items: group.items.map((word) => editPlacedWord(word, edits)),
  })),
 };
 const isGroup = itSelection.startsWith("group:");
 const rawKey = itSelection.replace(/^(preset|group):/u, "");
 const presetKey: ItWebQuickPreset =
  !isGroup &&
  (rawKey === "core20" ||
   rawKey === "all" ||
   rawKey === "band-1-3" ||
   rawKey === "band-4-6" ||
   rawKey === "band-7-9")
   ? rawKey
   : "core20";

 const vocabItems = getItWebVocabItemsByFilter(itCorpus, {
  preset: isGroup ? "all" : presetKey,
  groupIds: isGroup ? [rawKey] : undefined,
 });
 const practiceItems = buildExercisesFromVocabItems(vocabItems);
 const groupLabel = isGroup
  ? (itCorpus.groups.find((g) => g.id === rawKey)?.label ?? "Từ vựng IT")
  : (IT_PRESET_ITEMS.find((p) => p.key === presetKey)?.label ?? "Từ vựng IT");

 return {
  title: `IT / Làm Web · ${groupLabel}`,
  vocabItems,
  sentenceDictationItems: [],
  grammarItems: [],
  practiceItems,
 };
}

/** Builds the deck of the learner's own words: those they added and those they saved. */
export function buildCustomVaultBundle(
 customVocabItems: Parameters<typeof customVocabListToHanziHomeVocabItems>[0],
): StudyBundle {
 const vocabItems = customVocabListToHanziHomeVocabItems(customVocabItems);
 const practiceItems = buildExercisesFromVocabItems(vocabItems);
 return {
  title: OWN_WORDS_LABEL,
  vocabItems,
  sentenceDictationItems: [],
  grammarItems: [],
  practiceItems,
 };
}

/**
 * The scope selector value ("all" | "book:<bookKey>" | "lesson:<lessonId>") that names the
 * checked lessons, or "custom" when the checked set is none of those scopes.
 */
export function describeBookmarkedScope(
 selectedLessons: BookmarkedTextbookGroup["lessons"],
 bookmarkedGroups: readonly BookmarkedTextbookGroup[],
 allBookmarkedLessons: BookmarkedTextbookGroup["lessons"],
): string {
 if (selectedLessons.length === allBookmarkedLessons.length) return "all";
 const [onlyLesson] = selectedLessons;
 if (selectedLessons.length === 1 && onlyLesson) return `lesson:${onlyLesson.id}`;
 const selectedIds = new Set(selectedLessons.map((lesson) => lesson.id));
 const matchedGroup = bookmarkedGroups.find(
  (group) =>
   group.lessons.length === selectedLessons.length &&
   group.lessons.every((lesson) => selectedIds.has(lesson.id)),
 );
 return matchedGroup ? `book:${matchedGroup.bookKey}` : "custom";
}

/** Strips the "BÀI 1:" prefix that textbook lesson titles repeat before their own title. */
export function stripLessonNumberPrefix(title: string) {
 return title.replace(/^bài\s*\d+\s*[:：.·-]?\s*/iu, "").trim();
}

/**
 * Applies a vocabulary filter chip ("all" | "weak" | "hard" | "lesson:<lessonId>") using the
 * silent dictation grading for the weak and hard chips.
 */
export function filterHubVocab<T extends Pick<HanziHomeVocabItem, "hanzi" | "lessonId">>(
 items: readonly T[],
 filter: string,
 weaknessMap: VocabWeaknessMap,
): readonly T[] {
 if (filter === "weak") {
  return items.filter((item) => isWeakVocabEntry(vocabWeaknessEntry(weaknessMap, item.hanzi)));
 }
 if (filter === "hard") {
  return items.filter((item) => isHardVocabEntry(vocabWeaknessEntry(weaknessMap, item.hanzi)));
 }
 if (filter.startsWith("lesson:")) {
  const lessonId = filter.slice("lesson:".length);
  return items.filter((item) => item.lessonId === lessonId);
 }
 return items;
}
