import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const results = vi.hoisted(() => ({ status: "ready", waitingCount: 0, answers: new Map() }));

vi.mock("@/i18n/navigation", () => ({
 useRouter: () => ({ push: vi.fn() }),
 usePathname: () => "",
}));
vi.mock("./LessonExerciseResults", () => ({
 useLessonExerciseResults: () => ({ ...results, record: vi.fn() }),
}));

import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { loadAppMessages } from "@/i18n/messages";
import { BusinessChinesePracticeHeader } from "./BusinessChinesePracticeHeader";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";
import { LessonExercisesStrip } from "./LessonExercisesStrip";

const messages = await loadAppMessages("vi");
const lesson: TextbookLesson = {
 id: "lesson-1",
 bookKey: "nhip-cau",
 bookLabel: "Nhịp cầu",
 number: 1,
 rawTitle: "Bài 1",
 title: "Bài 1",
 intro: [],
 vocab: [],
 sections: [],
};
const cloze = (id: string): UniversalExerciseItem => ({
 id,
 category: "practice_cloze",
 prompt: "我们____合作。",
 interaction: { type: "cloze", expectedAnswer: "长期" },
});

/** Renders what stands above the exercises, for a learner who has these scores. */
function renderWithScores(scores: Record<string, number>, children: ReactNode) {
 results.answers = new Map(
  Object.entries(scores).map(([id, score]) => [
   id,
   {
    answer: { text: "长期" },
    score,
    created_at: "2026-12-27T03:00:00+00:00",
    attempt_count: 1,
   },
  ]),
 );
 return renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   {children}
  </NextIntlClientProvider>,
 );
}

function renderHeader(scores: Record<string, number>) {
 return renderWithScores(
  scores,
  <BusinessChinesePracticeHeader
   lesson={lesson}
   sections={lesson.sections}
   canonicalVocabularyTableIds={[]}
   translationSegments={[]}
   dictationEntryCount={0}
   practiceItems={[cloze("exercise-1"), cloze("exercise-2")]}
   openedItems={[]}
   onOpenItems={vi.fn()}
   onSelectSection={vi.fn()}
   onOpenReviewMode={vi.fn()}
   pip={{
    isPipOpen: false,
    pipWindow: null,
    closePip: vi.fn(),
    isInAppFloatingOpen: false,
    setIsInAppFloatingOpen: vi.fn(),
    pipMode: "practice",
    dictationSectionId: undefined,
    setDictationSectionId: vi.fn(),
    practiceScope: undefined,
    handleTogglePip: vi.fn(),
   }}
  />,
 );
}

describe("progress above the exercises of a lesson", () => {
 beforeEach(() => {
  results.status = "ready";
 });

 it("offers to go on only between the first answer and the last", () => {
  const untouched = renderHeader({});
  expect(untouched).toContain("Đã làm 0/2 câu");
  expect(untouched).not.toContain("Làm tiếp");

  const begun = renderHeader({ "exercise-1": 0 });
  expect(begun).toContain("Đã làm 1/2 câu");
  expect(begun).toContain("1 chưa đúng");
  expect(begun).toContain("Làm tiếp");

  const finished = renderHeader({ "exercise-1": 1, "exercise-2": 1 });
  expect(finished).toContain("Đã làm 2/2 câu");
  expect(finished).not.toContain("Làm tiếp");
 });

 it("does not count the answer of an exercise that is no longer in the lesson", () => {
  expect(renderHeader({ removed: 1 })).toContain("Đã làm 0/2 câu");
 });

 it("leaves the exercises of a guest as they were", () => {
  results.status = "hidden";
  const markup = renderHeader({});
  expect(markup).toContain("Luyện tập từng câu (2 câu)");
  expect(markup).not.toContain("Hiện bài làm cũ");
 });

 it("renders the answers-only toggle when the practice section has answer keys", () => {
  const keyedLesson: TextbookLesson = {
   ...lesson,
   sections: [
    {
     id: "practice",
     title: "Bài tập",
     category: "practice",
     blocks: [{ id: "q1", type: "paragraph", text: "1. 我们____合作。 → 长期", rows: [] }],
    },
   ],
  };
  const pip: BusinessChinesePipControls = {
   isPipOpen: false,
   pipWindow: null,
   closePip: vi.fn(),
   isInAppFloatingOpen: false,
   setIsInAppFloatingOpen: vi.fn(),
   pipMode: "practice",
   dictationSectionId: undefined,
   setDictationSectionId: vi.fn(),
   practiceScope: undefined,
   handleTogglePip: vi.fn(),
  };
  const baseProps = {
   lesson: keyedLesson,
   sections: keyedLesson.sections,
   canonicalVocabularyTableIds: [],
   translationSegments: [],
   dictationEntryCount: 0,
   practiceItems: [cloze("q1")],
   openedItems: [],
   onOpenItems: vi.fn(),
   onSelectSection: vi.fn(),
   onOpenReviewMode: vi.fn(),
   onToggleAnswersOnly: vi.fn(),
   pip,
  };
  const offMarkup = renderWithScores(
   {},
   <BusinessChinesePracticeHeader {...baseProps} isAnswersOnly={false} />,
  );
  expect(offMarkup).toContain("Xem toàn bộ đáp án");

  const onMarkup = renderWithScores(
   {},
   <BusinessChinesePracticeHeader {...baseProps} isAnswersOnly />,
  );
  expect(onMarkup).toContain("Hiện lại câu hỏi");
 });
});

describe("progress above the exercises of a listening book", () => {
 const sections: TextbookLesson["sections"] = [
  {
   id: "text",
   title: "Bài khóa",
   category: "text",
   blocks: [{ id: "line", type: "paragraph", text: "他们搬到这儿一个多月了。", rows: [] }],
  },
  {
   id: "practice",
   title: "Bài tập",
   category: "practice",
   blocks: [
    {
     id: "choice",
     type: "paragraph",
     text: "1. 这两个人是夫妻关系。\nA. 正确\nB. 错误 → Đáp án: A. 正确",
     rows: [],
    },
    {
     id: "second-choice",
     type: "paragraph",
     text: "2. 他们以前住楼房。\nA. 正确\nB. 错误 → Đáp án: B. 错误",
     rows: [],
    },
    // Answered aloud: the page only opens its key.
    { id: "question", type: "paragraph", text: "3. 谁搬家了？ → 答：老周。", rows: [] },
   ],
  },
 ];
 const renderStrip = (scores: Record<string, number>, shown = sections) =>
  renderWithScores(
   scores,
   <LessonExercisesStrip
    sections={shown}
    canonicalVocabularyTableIds={[]}
    onSelectSection={vi.fn()}
   />,
  );

 beforeEach(() => {
  results.status = "ready";
 });

 it("counts the exercises that take an answer on the page and brings the switch", () => {
  const begun = renderStrip({ choice: 1, question: 1 });
  expect(begun).toContain("Đã làm 1/2 câu");
  expect(begun).toContain("Hiện bài làm cũ");
  expect(begun).toContain("Làm tiếp");
  expect(renderStrip({ choice: 1, "second-choice": 0 })).not.toContain("Làm tiếp");
 });

 it("stays away from texts without exercises and from a guest", () => {
  expect(renderStrip({}, sections.slice(0, 1))).toBe("");
  results.status = "hidden";
  expect(renderStrip({})).toBe("");
 });
});
