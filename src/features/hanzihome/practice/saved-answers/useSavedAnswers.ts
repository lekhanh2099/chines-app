"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import {
 skipToken,
 useIsMutating,
 useMutation,
 useQuery,
 useQueryClient,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";

import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import { fetchLatestPracticeAttempts } from "@/features/hanzihome/practice/practice-attempt-api";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
 newQueuedPracticeAttempt,
 readQueuedPracticeAttempts,
 type NewPracticeAttempt,
 type QueuedPracticeAttempt,
} from "./practice-attempt-outbox";
import { previousAnswersStore } from "./previous-answers-store";
import {
 isInScope,
 withQueuedAttempts,
 type LatestAttempts,
 type SavedAnswersScope,
} from "./saved-answers";
import { savePracticeAnswer } from "./saved-answers-cache";

const FRESH_MS = 5 * 60 * 1000;
const NO_ATTEMPTS: LatestAttempts["attempts"] = [];
const NO_QUEUED: QueuedPracticeAttempt[] = [];

/** `hidden` belongs to guests: their answers are not kept, so there is nothing to show again. */
const savedAnswersStatusSchema = z.enum(["hidden", "loading", "failed", "ready"]);
export type SavedAnswersStatus = z.output<typeof savedAnswersStatusSchema>;

export type NewSavedAnswer = Pick<
 NewPracticeAttempt,
 "contentId" | "direction" | "answer" | "scorePercent"
> &
 Partial<Pick<NewPracticeAttempt, "responseMs">>;

/**
 * The learner's newest answers for one screen: what the server has plus what still waits on this
 * device. `contentIds` needs a stable identity. Nothing is read while `isEnabled` is false.
 */
export function useSavedAnswers({
 surface,
 contentIds,
 isEnabled = true,
}: SavedAnswersScope & { isEnabled?: boolean }) {
 const t = useTranslations("SavedAnswers");
 const queryClient = useQueryClient();
 const session = useOptionalClientSession();
 const userId = session?.userId ?? null;
 const isSessionKnown = session?.isResolved ?? true;
 const isOnline = useOnlineStatus();

 useEffect(() => previousAnswersStore.actions.hydrate(), []);

 const latest = useQuery({
  queryKey: hanzihomeQueryKeys.latestPracticeAttempts(userId, surface, contentIds),
  queryFn: userId
   ? async (): Promise<LatestAttempts> => ({
      surface,
      contentIds,
      attempts: await fetchLatestPracticeAttempts({ surface, contentIds }, userId),
     })
   : skipToken,
  enabled: isEnabled,
  staleTime: FRESH_MS,
  refetchOnWindowFocus: false,
 });
 const queued = useQuery({
  queryKey: hanzihomeQueryKeys.queuedPracticeAttempts(userId),
  // Screens share this query, so whether one of them is enabled must not change what it reads.
  queryFn: userId ? () => readQueuedPracticeAttempts(userId) : skipToken,
  enabled: isEnabled,
  networkMode: "always",
  staleTime: 0,
  retry: false,
 });

 const mutationKey = hanzihomeQueryKeys.savePracticeAttempt(userId);
 const isSaving = useIsMutating({ mutationKey }) > 0;
 const { mutate } = useMutation({
  mutationKey,
  mutationFn: (attempt: QueuedPracticeAttempt) => savePracticeAnswer(queryClient, attempt),
  networkMode: "always",
  onError: (_error, attempt) =>
   toast.error(t("saveFailed"), {
    action: { label: t("saveAgain"), onClick: () => mutate(attempt) },
   }),
 });
 // A page takes a moment to learn who is signed in, longer on a weak connection. What is answered
 // in the meantime waits here.
 const unownedRef = useRef<{ answer: NewSavedAnswer; answeredAt: Date }[]>([]);
 const save = useCallback(
  (answer: NewSavedAnswer, answeredAt = new Date()) => {
   if (userId) {
    const payload = { surface, responseMs: null, ...answer };
    mutate(newQueuedPracticeAttempt(userId, payload, answeredAt));
   } else if (!isSessionKnown) unownedRef.current.push({ answer, answeredAt });
  },
  [isSessionKnown, mutate, surface, userId],
 );
 useEffect(() => {
  if (!isSessionKnown) return;
  for (const { answer, answeredAt } of unownedRef.current.splice(0)) save(answer, answeredAt);
 }, [isSessionKnown, save]);

 const waiting = useMemo(
  () => (queued.data ?? NO_QUEUED).filter((attempt) => isInScope({ surface, contentIds }, attempt)),
  [contentIds, queued.data, surface],
 );
 const attempts = useMemo(
  () =>
   withQueuedAttempts(
    { surface, contentIds, attempts: latest.data?.attempts ?? NO_ATTEMPTS },
    waiting,
   ),
  [contentIds, latest.data, surface, waiting],
 );

 let status: SavedAnswersStatus = "loading";
 if (!isEnabled || (isSessionKnown && !userId)) status = "hidden";
 else if (latest.data) status = "ready";
 else if (latest.isError || latest.fetchStatus === "paused") status = "failed";

 return {
  status,
  attempts,
  /** Answers that the server does not have yet, once no request for them is running. */
  waitingCount: isOnline && isSaving ? 0 : waiting.length,
  save,
 };
}
