"use client";

import { Typography } from "@/components/ui/display/typography";
import {
 containsHanziText,
 getHanziTypographyStyle,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { splitTrailingTranslation } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 BusinessChineseTextHeading,
 type BusinessChineseTextProps,
} from "./BusinessChineseGlyphText";
import {
 businessChineseTableColumns,
 isChineseOnlyText,
 parsePracticeExerciseItem,
 splitBusinessChineseExercise,
 splitBusinessChineseGrammarExample,
 splitPipePhraseDrill,
} from "./business-chinese-study-utils";

type LessonBlock = TextbookLesson["sections"][number]["blocks"][number];

function tableText(block: LessonBlock, displayMode: LessonDisplayMode) {
 const { visibleColumnIndexes } = businessChineseTableColumns(
  block,
  displayMode,
  displayMode.showAnswers,
 );
 return [
  block.text,
  ...block.rows.map((row) => visibleColumnIndexes.map((index) => row[index]).join(" ")),
 ].join("\n");
}

function exerciseText(block: LessonBlock) {
 const { prompt, answer } = block.text.includes("→")
  ? splitBusinessChineseExercise(block.text)
  : { prompt: block.text, answer: "" };
 const { displayPrompt, choices } = parsePracticeExerciseItem(prompt, answer);
 return [
  displayPrompt,
  ...choices.map((choice) => `${choice.key}. ${splitTrailingTranslation(choice.text).source}`),
 ].join("\n");
}

/**
 * A lesson block that the learner has not come near: one element with its text, at the anchors of
 * the complete block. Answers and switched-off meanings stay out of it, like on the complete block.
 */
export function BusinessChineseBlockStandIn({
 block,
 exercise,
 translation = "",
 displayMode,
 variant,
 weight,
 learnerContent,
}: {
 block: LessonBlock;
 exercise: boolean;
 translation?: string;
 displayMode: LessonDisplayMode;
} & Pick<BusinessChineseTextProps, "variant" | "weight" | "learnerContent">) {
 const showsMeaning = displayMode.showMeaning && displayMode.revealMode !== "tap";
 let text = "";
 let meaning = translation;
 if (block.type === "table") text = tableText(block, displayMode);
 else if (exercise) text = exerciseText(block);
 else {
  const inline = splitTrailingTranslation(block.text);
  const example = splitBusinessChineseGrammarExample(inline.source);
  text = splitPipePhraseDrill(example.source).join("\n") || example.source;
  meaning ||= example.translation || inline.translation;
 }
 return (
  <BusinessChineseTextHeading text={text} variant={variant} learnerContent={learnerContent}>
   <Typography
    as="div"
    id={block.id}
    data-textbook-block={block.id}
    data-audio-cue-target={block.audioCue ? block.id : undefined}
    lang={containsHanziText(text) ? "zh-CN" : undefined}
    variant={variant}
    weight={weight}
    leading="learner"
    wrapping="preWrap"
    style={isChineseOnlyText(text) ? getHanziTypographyStyle(displayMode) : undefined}
    className={exercise ? "min-h-34 scroll-mt-24" : "scroll-mt-24"}
   >
    {showsMeaning && meaning ? `${text}\n${meaning}` : text}
   </Typography>
  </BusinessChineseTextHeading>
 );
}
