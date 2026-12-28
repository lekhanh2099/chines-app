import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 businessChineseVisibleBlocks,
 pairPracticeBlankAnswers,
 parsePracticeExerciseItem,
 splitBusinessChineseExercise,
 type ParsedPracticeExerciseItem,
} from "./business-chinese-study-utils";

type LessonSection = TextbookLesson["sections"][number];
type LessonBlock = LessonSection["blocks"][number];

/** Whether a block of a practice section is an exercise: it has a key, in the block or paired with it. */
export function isTextbookExercise(block: LessonBlock, pairedAnswers: ReadonlyMap<string, string>) {
 return block.type === "paragraph" && (block.text.includes("→") || pairedAnswers.has(block.id));
}

/** An exercise block as its screen needs it, with the source text of the key. */
export function readTextbookExercise(block: LessonBlock, pairedAnswer = "") {
 const { prompt, answer } = pairedAnswer
  ? { prompt: block.text, answer: pairedAnswer }
  : splitBusinessChineseExercise(block.text);
 return { item: parsePracticeExerciseItem(prompt, answer), answer };
}

/** Whether the learner writes the answer on the lesson page; other exercises only show their key there. */
export function takesWrittenAnswer(item: ParsedPracticeExerciseItem) {
 return item.hasBlank || item.reorderTokens.length > 0 || item.keywordHint !== "";
}

/** The exercises that can be answered on the lesson page, by the id of their block. */
export function answerableExerciseIds(
 sections: readonly LessonSection[],
 canonicalVocabularyTableIds: readonly string[],
): ReadonlySet<string> {
 const ids = new Set<string>();
 for (const section of sections) {
  if (section.category !== "practice") continue;
  const blocks = businessChineseVisibleBlocks(section, canonicalVocabularyTableIds);
  const { pairedAnswers } = pairPracticeBlankAnswers(blocks);
  for (const block of blocks) {
   if (!isTextbookExercise(block, pairedAnswers)) continue;
   const { item } = readTextbookExercise(block, pairedAnswers.get(block.id));
   if (item.choices.length > 0 || takesWrittenAnswer(item)) ids.add(block.id);
  }
 }
 return ids;
}
