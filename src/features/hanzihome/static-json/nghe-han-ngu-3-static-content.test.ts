import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
 parsePracticeExerciseItem,
 splitBusinessChineseExercise,
} from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import { adaptAllLessonExercises } from "@/features/hanzihome/components/practice/universal-exercise-adapter";
import { extractTextbookDictationSections } from "@/features/hanzihome/practice/textbook-dictation-texts";
import { splitTrailingTranslation } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";

import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
 isListeningSkillBookKey,
} from "./business-chinese-static-content";

describe("nghe-han-ngu-3 static listening content", () => {
 it("ships 12 bilingual listening lessons with text and interactive ABCD / True-False / oral Q&A exercises only", () => {
  const [book] = getTextbookCatalogForBookKeys(["nghe-han-ngu-3"]);
  expect(book).toBeDefined();
  expect(book?.lessons).toHaveLength(12);
  expect(isListeningSkillBookKey("nghe-han-ngu-3")).toBe(true);

  let totalAbcd = 0;
  let totalTf = 0;
  let totalQa = 0;

  for (let number = 1; number <= 12; number += 1) {
   const lesson = getTextbookLesson("nghe-han-ngu-3", number);
   expect(lesson).not.toBeNull();
   if (!lesson) continue;

   // No vocabulary, grammar, overview, or core sections.
   expect(lesson.vocab).toEqual([]);
   const categories = new Set(lesson.sections.map((section) => section.category));
   expect(categories).toEqual(new Set(["text", "practice"]));

   // Sections follow the textbook order: short listening ABCD first, then main text,
   // then main practice, then extended listening passages paired with their exercises.
   expect(lesson.sections[0]?.category).toBe("practice");
   expect(lesson.sections[1]?.category).toBe("text");
   expect(lesson.sections[2]?.category).toBe("practice");

   // Every lesson has 3 bilingual text sections (main + 2 extended listening passages).
   const textSections = lesson.sections.filter((section) => section.category === "text");
   expect(textSections).toHaveLength(3);
   for (const section of textSections) {
    const paragraphs = section.blocks.filter((block) => block.type === "paragraph");
    expect(paragraphs.length).toBeGreaterThan(0);
    for (const paragraph of paragraphs) {
     expect(paragraph.text.trim().length).toBeGreaterThan(0);
     expect(paragraph.translation?.trim().length ?? 0).toBeGreaterThan(0);
    }
   }

   // Dictation extracts strictly the 3 text sections.
   const dictationSections = extractTextbookDictationSections(lesson);
   expect(dictationSections).toHaveLength(3);

   // Every practice paragraph parses into interactive ABCD (4 choices) or True/False (2 choices)
   // with bilingual prompt and bilingual choice translations.
   const practiceParagraphs = lesson.sections
    .filter((section) => section.category === "practice")
    .flatMap((section) => section.blocks)
    .filter((block) => block.type === "paragraph");
   expect(practiceParagraphs.length).toBeGreaterThan(0);

   for (const block of practiceParagraphs) {
    expect(block.translation?.trim().length ?? 0).toBeGreaterThan(0);
    const { prompt, answer } = splitBusinessChineseExercise(block.text);
    const parsed = parsePracticeExerciseItem(prompt, answer);
    if (parsed.choices.length > 0) {
     expect(parsed.correctChoice).toMatch(/^[A-D]$/);
     expect(parsed.choices.length === 4 || parsed.choices.length === 2).toBe(true);

     for (const choice of parsed.choices) {
      const split = splitTrailingTranslation(choice.text);
      expect(split.source.length).toBeGreaterThan(0);
      expect(split.translation.length).toBeGreaterThan(0);
     }

     if (parsed.choices.length === 4) totalAbcd += 1;
     else totalTf += 1;
    } else {
     const splitAnswer = splitTrailingTranslation(answer);
     expect(splitAnswer.source.length).toBeGreaterThan(0);
     expect(splitAnswer.translation.length).toBeGreaterThan(0);
     totalQa += 1;
    }
   }

   // Universal interactive runner adapts every single practice question.
   const universalItems = adaptAllLessonExercises(lesson);
   expect(universalItems).toHaveLength(practiceParagraphs.length);
  }

  expect(totalAbcd).toBe(246);
  expect(totalTf).toBe(110);
  expect(totalQa).toBe(104);
 });

 it("attaches verified local MP3 audio tracks and valid cue ranges for lessons 1 to 6", () => {
  const publicDir = path.join(process.cwd(), "public");
  let sectionAudioCount = 0;
  let blockCueCount = 0;
  let sentenceCueCount = 0;

  for (const number of [1, 2, 3, 4, 5, 6]) {
   const lesson = getTextbookLesson("nghe-han-ngu-3", number);
   expect(lesson).not.toBeNull();
   if (!lesson) continue;

   for (const section of lesson.sections) {
    expect(section.audio?.src).toMatch(/^\/audio\/nghe-han-ngu-3\/l0[1-6]-.+\.mp3$/);
    if (section.audio) {
     sectionAudioCount += 1;
     expect(existsSync(path.join(publicDir, section.audio.src))).toBe(true);
    }
    for (const block of section.blocks) {
     if (block.audioCue) {
      blockCueCount += 1;
      expect(existsSync(path.join(publicDir, block.audioCue.src))).toBe(true);
      expect(block.audioCue.startSec).toBeGreaterThanOrEqual(0);
      expect(block.audioCue.endSec).toBeGreaterThan(block.audioCue.startSec);
     }
     for (const cue of block.sentenceAudioCues ?? []) {
      sentenceCueCount += 1;
      expect(existsSync(path.join(publicDir, cue.src))).toBe(true);
      expect(cue.startSec).toBeGreaterThanOrEqual(0);
      expect(cue.endSec).toBeGreaterThan(cue.startSec);
     }
    }
   }
  }

  expect(sectionAudioCount).toBe(40);
  expect(blockCueCount).toBe(117);
  expect(sentenceCueCount).toBe(289);
 });
});
