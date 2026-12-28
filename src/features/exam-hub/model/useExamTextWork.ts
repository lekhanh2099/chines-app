"use client";

import { useRoundState } from "@/features/hanzihome/practice/saved-answers/useRoundState";
import { useExamResults } from "./useExamResults";

/** What the learner did with the typed answers of a panel since it opened, by item id. */
type ExamTextWork = {
 drafts: Readonly<Record<string, string>>;
 /** The draft as it was when it was last compared with the open answer. */
 checkedDrafts: Readonly<Record<string, string>>;
 openIds: Readonly<Record<string, boolean>>;
};
const NO_WORK: ExamTextWork = { drafts: {}, checkedDrafts: {}, openIds: {} };

/** The typed answers of an exam panel: the work of this visit over the answers saved before. */
export function useExamTextWork({ isSession }: { isSession: boolean }) {
 const { status, waitingCount, answers, shownAnswers, record } = useExamResults({ isSession });
 const { state: work, update } = useRoundState(NO_WORK, ({ drafts }) => ({
  ...NO_WORK,
  // A saved draft belongs to the earlier answers now; only text that is not saved would be lost.
  drafts: Object.fromEntries(
   Object.entries(drafts).filter(([id, draft]) => draft && draft !== answers.get(id)?.answer.text),
  ),
 }));

 const savedTextOf = (id: string) => shownAnswers.get(id)?.answer.text;
 const draftOf = (id: string) => work.drafts[id] ?? savedTextOf(id) ?? "";
 const isOpen = (id: string) => work.openIds[id] === true;

 /** Opens the answer of an item next to the draft and saves the draft, unless it is known already. */
 const check = (id: string, isCorrect: boolean) => {
  const draft = draftOf(id);
  update((current) => ({
   ...current,
   checkedDrafts: { ...current.checkedDrafts, [id]: draft },
   openIds: { ...current.openIds, [id]: true },
  }));
  if (draft.trim() && draft !== work.checkedDrafts[id] && draft !== savedTextOf(id)) {
   record(id, draft, isCorrect);
  }
 };

 return {
  results: { status, waitingCount, answers },
  draftOf,
  isOpen,
  /** Whether the answer is open and the draft has not changed since the last check. */
  isChecked: (id: string) => isOpen(id) && work.checkedDrafts[id] === draftOf(id),
  /** The saved answer of an item, until another draft was checked here. */
  previousAnswerOf: (id: string) => {
   const draft = work.drafts[id];
   return draft !== undefined && draft === work.checkedDrafts[id]
    ? undefined
    : shownAnswers.get(id);
  },
  setDraft: (id: string, draft: string) =>
   update((current) => ({ ...current, drafts: { ...current.drafts, [id]: draft } })),
  check,
  close: (id: string) =>
   update((current) => ({ ...current, openIds: { ...current.openIds, [id]: false } })),
  closeAll: () => update((current) => ({ ...current, openIds: {} })),
  /** Makes the items ready to be answered again: every answer closed, the drafts kept. */
  startAgain: () => update(({ drafts }) => ({ ...NO_WORK, drafts })),
  /** Like `startAgain`, with blank fields for these items. */
  startBlank: (items: readonly { id: string }[]) =>
   update(({ drafts }) => {
    const ids = new Set(items.map(({ id }) => id));
    return {
     ...NO_WORK,
     drafts: Object.fromEntries(Object.entries(drafts).filter(([id]) => !ids.has(id))),
    };
   }),
 };
}
