import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { adaptTextbookPracticeToUniversal } from "@/features/hanzihome/components/practice/universal-exercise-adapter";
import { LATEST_ATTEMPTS_MAX_CONTENT_IDS } from "@/features/hanzihome/practice/practice-attempt.schemas";
import { extractTextbookDictationSections } from "@/features/hanzihome/practice/textbook-dictation-texts";
import { translationSegmentsFromTextbook } from "@/features/hanzihome/practice/translation-practice";
import { getTextbookLessonOnServer } from "@/features/hanzihome/static-json/course-textbooks.server";
import {
 getCourseTextbookCatalog,
 getTextbookCatalog,
} from "@/features/hanzihome/static-json/textbook-catalog";

const books = [...getTextbookCatalog(), ...getCourseTextbookCatalog()];
const repeated = (ids: readonly string[]) => ids.filter((id, index) => ids.indexOf(id) !== index);

/** Saved answers are found by these ids, so two items with one id would share their answer. */
describe("ids of what a learner answers in a textbook lesson", () => {
 it.each(books.map(({ key, lessons }) => ({ key, lessons })))(
  "are different within every lesson of $key, and fit into one request",
  ({ key, lessons }) => {
   for (const { number } of lessons) {
    const lesson = getTextbookLessonOnServer(key, number);
    if (!lesson) throw new Error(`Lesson ${number} of ${key} is missing`);

    const translations = translationSegmentsFromTextbook(lesson).map(({ id }) => id);
    expect(repeated(translations), `translations of lesson ${number}`).toEqual([]);
    expect(translations.length).toBeLessThanOrEqual(LATEST_ATTEMPTS_MAX_CONTENT_IDS);

    const dictations = extractTextbookDictationSections(lesson).flatMap(({ id, entries }) => [
     `${id}:passage`,
     ...entries.map((entry) => entry.id),
    ]);
    expect(repeated(dictations), `dictations of lesson ${number}`).toEqual([]);

    const exercises = lesson.sections
     .filter(({ category }) => category === "practice")
     .flatMap(({ blocks }) => adaptTextbookPracticeToUniversal(blocks).map(({ id }) => id));
    expect(repeated(exercises), `exercises of lesson ${number}`).toEqual([]);
   }
  },
 );
});
