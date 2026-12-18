import type { DictationDiffToken } from "@/features/hanzihome/practice/dictation-comparison";
import type { DictationAttempt } from "@/features/dictation/dictation-session";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";

export type DictationMode = "zh-to-zh" | "vi-to-zh" | "meaning-to-zh";

export const ALL_PIP_DICTATION_SECTION_ID = "__all__";

export type PipDictationSectionOption = {
 readonly id: string;
 readonly label: string;
 readonly count: number;
};

/** Distinct sentence-dictation sections in source order. */
export function pipDictationSectionOptions(
 items: readonly HanziHomeVocabItem[],
): PipDictationSectionOption[] {
 const byId = new Map<string, { label: string; count: number }>();
 for (const item of items) {
  const id = item.dictationSectionId;
  if (!id) continue;
  const existing = byId.get(id);
  if (existing) {
   existing.count += 1;
  } else {
   byId.set(id, { label: item.category || item.pos.raw_vi || id, count: 1 });
  }
 }
 return Array.from(byId.entries()).map(([id, value]) => ({
  id,
  label: value.label,
  count: value.count,
 }));
}

/** Resolves a requested section id against available sections, falling back to all items. */
export function resolvePipDictationSectionId(
 requestedId: string | undefined,
 sections: readonly PipDictationSectionOption[],
): string {
 if (requestedId && sections.some((section) => section.id === requestedId)) {
  return requestedId;
 }
 return ALL_PIP_DICTATION_SECTION_ID;
}

/** Header menu order, labels and descriptions for the three word-dictation modes. */
export const pipDictationModeOptions: ReadonlyArray<{
 mode: DictationMode;
 label: string;
 shortLabel: string;
 description: string;
}> = [
 {
  mode: "zh-to-zh",
  label: "Nghe Trung ➔ Hán",
  shortLabel: "Trung",
  description: "Nghe ghi âm hoặc TTS",
 },
 {
  mode: "vi-to-zh",
  label: "Nghe Việt ➔ Hán",
  shortLabel: "Việt",
  description: "Nghe đọc nghĩa tiếng Việt",
 },
 {
  mode: "meaning-to-zh",
  label: "Nhìn nghĩa ➔ Hán",
  shortLabel: "Nghĩa",
  description: "Ôn bằng nghĩa và từ loại, không cần nghe",
 },
];

export type AttemptResult = Pick<DictationAttempt, "score" | "responseMs"> & {
 diff: DictationDiffToken[];
};

type SummaryStats = {
 accuracy: number;
 avgCpm: number;
 perfectCount: number;
 /** Distinct words of the session; a word queued again after a mistake counts once. */
 wordCount: number;
 mistakes: HanziHomeVocabItem[];
};

/** Expected characters the answer got wrong (replaced, left out or swapped), in word order. */
export function pipDictationMissedChars(diff: readonly DictationDiffToken[]): string {
 return diff
  .filter(
   (token) => token.kind === "missing" || token.kind === "replace" || token.kind === "transpose",
  )
  .map((token) => token.expected ?? "")
  .join("");
}

/** True when the answer is exactly another word of the deck rather than a misspelling. */
export function isPipDictationOtherDeckWord(
 answer: string,
 expectedHanzi: string,
 deckHanzi: ReadonlySet<string>,
) {
 const trimmed = answer.trim();
 return trimmed !== expectedHanzi && deckHanzi.has(trimmed);
}

/** A word answered wrong comes back this many cards later in the same session. */
export const PIP_DICTATION_REQUEUE_GAP = 4;

/** Queue position where a word answered wrong at `currentIndex` comes back. */
export function pipDictationRequeuePosition(currentIndex: number, queueLength: number) {
 return Math.min(queueLength, currentIndex + PIP_DICTATION_REQUEUE_GAP);
}

/** Attempts keyed by queue position after one card is inserted at `position`. */
export function shiftPipDictationAttempts(
 attempts: ReadonlyMap<number, AttemptResult>,
 position: number,
): Map<number, AttemptResult> {
 return new Map(
  Array.from(attempts, ([index, attempt]): [number, AttemptResult] => [
   index >= position ? index + 1 : index,
   attempt,
  ]),
 );
}

const dictationModeStorageKey = "hanzihome:pip-dictation-mode";

/** Initial dictation mode: explicit prop, then the remembered browser choice, then zh-to-zh. */
export function initialPipDictationMode(initialMode?: DictationMode): DictationMode {
 if (initialMode) return initialMode;
 if (typeof window !== "undefined") {
  try {
   const saved = window.localStorage.getItem(dictationModeStorageKey);
   const remembered = pipDictationModeOptions.find((option) => option.mode === saved);
   if (remembered) return remembered.mode;
  } catch {
   // Ignore storage errors
  }
 }
 return "zh-to-zh";
}

/** Remembers the chosen dictation mode for the next session. */
export function rememberPipDictationMode(mode: DictationMode) {
 if (typeof window === "undefined") return;
 try {
  window.localStorage.setItem(dictationModeStorageKey, mode);
 } catch {
  // Ignore storage errors
 }
}

/** Speech rate cycle 1.0x → 1.2x → 0.8x → 1.0x. */
export function nextPipDictationSpeechRate(prev: number) {
 if (prev === 1.0) return 1.2;
 if (prev === 1.2) return 0.8;
 return 1.0;
}

/** Fisher–Yates shuffled index order for `length` items. */
export function shuffledPipDictationIndices(length: number, random: () => number = Math.random) {
 const indices = Array.from({ length }, (_, i) => i);
 for (let i = indices.length - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1));
  const temp = indices[i];
  indices[i] = indices[j] ?? j;
  indices[j] = temp ?? i;
 }
 return indices;
}

/**
 * Session accuracy, average typing speed and the words that still need review. A word queued again
 * after a mistake counts once, graded by its first answer.
 */
export function pipDictationSummaryStats(
 activeItems: readonly HanziHomeVocabItem[],
 sessionAttempts: ReadonlyMap<number, AttemptResult>,
): SummaryStats {
 const words = Array.from(new Set(activeItems));
 const firstAttempts = new Map<HanziHomeVocabItem, AttemptResult>();
 activeItems.forEach((item, index) => {
  const attempt = sessionAttempts.get(index);
  if (attempt && !firstAttempts.has(item)) firstAttempts.set(item, attempt);
 });
 const attemptsArray = Array.from(firstAttempts.values());
 const attemptedCount = attemptsArray.length;
 if (attemptedCount === 0) {
  const emptyMistakes: HanziHomeVocabItem[] = [];
  return {
   accuracy: 100,
   avgCpm: 0,
   perfectCount: 0,
   wordCount: words.length,
   mistakes: emptyMistakes,
  };
 }

 const totalScore = attemptsArray.reduce((acc, curr) => acc + curr.score, 0);
 const accuracy = Math.round(totalScore / attemptedCount);

 let totalCpm = 0;
 let cpmCount = 0;
 for (const [index, att] of sessionAttempts.entries()) {
  if (att.responseMs && att.responseMs > 0) {
   const chars = activeItems[index]?.hanzi.length ?? 0;
   if (chars === 0) continue;
   const cpm = Math.round((chars / (att.responseMs / 1000)) * 60);
   totalCpm += cpm;
   cpmCount++;
  }
 }
 const avgCpm = cpmCount > 0 ? Math.round(totalCpm / cpmCount) : 0;

 const mistakes = words.filter((item) => {
  const attempt = firstAttempts.get(item);
  return !attempt || attempt.score < 100;
 });

 return {
  accuracy,
  avgCpm,
  perfectCount: attemptedCount - mistakes.length,
  wordCount: words.length,
  mistakes,
 };
}
