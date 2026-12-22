import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { businessChineseVisibleBlocks } from "./business-chinese-study-utils";

/**
 * Enough Hanzi for the first screen of a lesson on a laptop. More makes a phone work longer before
 * the page responds; less shows text on a large screen without its Pinyin for a moment.
 */
export const LESSON_GLYPH_BUDGET = 600;

/** The words the vocabulary preview shows before the learner scrolls inside it. */
export const VOCABULARY_PREVIEW_GLYPH_BUDGET = 60;

type LessonSection = TextbookLesson["sections"][number];

/** Everything a list of lesson blocks shows, to count how much of the glyph budget it takes. */
export function businessChineseBlocksText(blocks: LessonSection["blocks"]): string {
 return blocks.map((block) => [block.text, ...block.rows.flat()].join("")).join("");
}

export function businessChineseSectionText(
 section: LessonSection,
 canonicalVocabularyTableIds: readonly string[],
): string {
 return businessChineseBlocksText(
  businessChineseVisibleBlocks(section, canonicalVocabularyTableIds),
 );
}
