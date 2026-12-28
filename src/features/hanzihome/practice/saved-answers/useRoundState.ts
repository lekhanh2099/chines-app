"use client";

import { useState } from "react";
import { useSelector } from "@tanstack/react-store";

import { previousAnswersStore } from "./previous-answers-store";

/**
 * What the learner did on a screen since it opened. Moving the switch for earlier answers begins a
 * new round of practice, which starts from what `carryOver` keeps of the last one.
 */
export function useRoundState<T>(initial: T, carryOver: (state: T) => T) {
 const round = useSelector(previousAnswersStore, (store) => store.round);
 const [stored, setStored] = useState({ round, state: initial });
 const stateOf = (value: typeof stored) =>
  value.round === round ? value.state : carryOver(value.state);
 return {
  state: stateOf(stored),
  update: (change: (state: T) => T) =>
   setStored((current) => ({ round, state: change(stateOf(current)) })),
 };
}
