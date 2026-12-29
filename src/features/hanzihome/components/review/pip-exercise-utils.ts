import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";

export const ALL_PIP_PRACTICE_SCOPE = "__all__";
export const CONTEXTUAL_PIP_PRACTICE_SCOPE = "vocab_cloze";
export const TEXTBOOK_PIP_PRACTICE_SCOPE = "textbook";

export type PipPracticeScopeOption = {
 readonly id: string;
 readonly label: string;
 readonly count: number;
};

/** Available exercise scope filters when a deck mixes contextual drills and textbook exercises. */
export function pipPracticeScopeOptions(
 items: readonly UniversalExerciseItem[],
): PipPracticeScopeOption[] {
 let vocabCount = 0;
 let textbookCount = 0;
 for (const item of items) {
  if (item.category === "vocab_cloze") vocabCount += 1;
  else textbookCount += 1;
 }
 if (vocabCount === 0 || textbookCount === 0) return [];
 return [
  { id: CONTEXTUAL_PIP_PRACTICE_SCOPE, label: "Ngữ cảnh", count: vocabCount },
  { id: TEXTBOOK_PIP_PRACTICE_SCOPE, label: "Giáo trình", count: textbookCount },
  { id: ALL_PIP_PRACTICE_SCOPE, label: "Tất cả", count: items.length },
 ];
}

/** Resolves a requested exercise scope id against available options, falling back to all items. */
export function resolvePipPracticeScope(
 requestedScope: string | undefined,
 options: readonly PipPracticeScopeOption[],
): string {
 if (requestedScope && options.some((option) => option.id === requestedScope)) {
  return requestedScope;
 }
 return ALL_PIP_PRACTICE_SCOPE;
}

/** Filters exercise items by the active PiP practice scope. */
export function filterPipPracticeItems(
 items: readonly UniversalExerciseItem[],
 scopeId: string,
): readonly UniversalExerciseItem[] {
 if (scopeId === CONTEXTUAL_PIP_PRACTICE_SCOPE) {
  const filtered = items.filter((item) => item.category === "vocab_cloze");
  return filtered.length > 0 ? filtered : items;
 }
 if (scopeId === TEXTBOOK_PIP_PRACTICE_SCOPE) {
  const filtered = items.filter((item) => item.category !== "vocab_cloze");
  return filtered.length > 0 ? filtered : items;
 }
 return items;
}

/** The correct answer shown after a wrong attempt, or undefined when the interaction has none. */
export function getTargetAnswer(item: UniversalExerciseItem): string | undefined {
 const interaction = item.interaction;
 if (interaction.type === "cloze") {
  return interaction.expectedAnswer;
 }
 if (interaction.type === "choice") {
  const opt = interaction.options.find((o) => o.key === interaction.correctKey);
  return opt ? `${opt.key}. ${opt.label}` : interaction.correctKey;
 }
 if (interaction.type === "reorder") {
  return interaction.correctOrder.join(" ");
 }
 if (interaction.type === "open") {
  return interaction.suggestedAnswer;
 }
 return undefined;
}
