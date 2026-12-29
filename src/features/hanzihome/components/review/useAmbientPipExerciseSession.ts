"use client";

import { useCallback, useMemo, useState } from "react";
import { useUniversalExerciseSession } from "@/features/hanzihome/components/practice/useUniversalExerciseSession";
import type { AmbientPipExerciseRunnerProps } from "./AmbientPipExerciseRunner";
import {
 filterPipPracticeItems,
 pipPracticeScopeOptions,
 resolvePipPracticeScope,
} from "./pip-exercise-utils";

/** Owns the PiP exercise session: scope filter, active deck, shuffle, wrong-answer requeue and checks. */
export function useAmbientPipExerciseSession(
 rawItems: AmbientPipExerciseRunnerProps["items"],
 initialPracticeScope?: string,
) {
 const scopeOptions = useMemo(() => pipPracticeScopeOptions(rawItems), [rawItems]);
 const [selectedScopeId, setSelectedScopeId] = useState<string>(() =>
  resolvePipPracticeScope(initialPracticeScope, scopeOptions),
 );
 const activeScopeId = resolvePipPracticeScope(selectedScopeId, scopeOptions);

 const scopedItems = useMemo(
  () => filterPipPracticeItems(rawItems, activeScopeId),
  [activeScopeId, rawItems],
 );

 const session = useUniversalExerciseSession({ rawItems: scopedItems });

 const handleSelectScope = useCallback(
  (nextScopeId: string) => {
   const resolved = resolvePipPracticeScope(nextScopeId, scopeOptions);
   if (resolved === activeScopeId) return;
   session.stopSpeech();
   setSelectedScopeId(resolved);
  },
  [activeScopeId, scopeOptions, session],
 );

 return {
  ...session,
  scopeOptions,
  selectedScopeId: activeScopeId,
  handleSelectScope,
 };
}
