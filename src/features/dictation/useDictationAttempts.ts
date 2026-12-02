"use client";

import { useMutation } from "@tanstack/react-query";
import { useClientSession } from "@/components/providers/QueryProvider";
import {
 savePracticeAttempt,
 type PracticeAttemptPayload,
} from "@/features/hanzihome/practice/practice-attempt-api";
import type { DictationAttempt } from "./dictation-session";
import { dictationPracticePayload } from "./dictation-workspace-utils";

export function useDictationAttempts() {
 const { userId } = useClientSession();
 const attemptMutation = useMutation({
  mutationFn: (payload: PracticeAttemptPayload) =>
   savePracticeAttempt(payload, { expectedOwnerId: userId ?? undefined }),
 });
 const persistAttempt = (attempt: DictationAttempt) => {
  attemptMutation.reset();
  attemptMutation.mutate(dictationPracticePayload(attempt));
 };
 return {
  persistAttempt,
  attemptSaveError: attemptMutation.error?.message ?? "",
 };
}
