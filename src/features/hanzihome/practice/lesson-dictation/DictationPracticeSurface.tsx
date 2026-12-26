"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { useClientSession } from "@/components/providers/QueryProvider";
import { Card } from "@/components/ui/layout/card";
import { Typography } from "@/components/ui/display/typography";
import {
 createDictationAttempt,
 type DictationAttempt,
} from "@/features/dictation/dictation-session";
import { buildDictationDiff } from "@/features/hanzihome/practice/dictation-comparison";
import {
 dictationSentenceKey,
 type DictationAudioClip,
} from "@/features/hanzihome/practice/textbook-dictation-texts";
import { prefetchTTSAudio, sequenceSynthesisRate } from "@/hooks/tts/tts-audio-request";
import { splitSpeechSegments } from "@/hooks/tts/tts-text";
import { DEFAULT_MANDARIN_VOICE } from "@/hooks/useTTS";
import { useListeningHotkeys } from "@/features/hanzihome/listening/useListeningHotkeys";
import { useSharedMandarinTts } from "@/features/speech/MandarinTtsProvider";
import { decodeJson, encodeJson } from "@/lib/schema/storage";

import {
 DICTATION_PLAYBACK_RATES,
 LessonDictationMode,
 type LessonDictationEntry,
 firstMistakeCaret,
 scorePassageBySentence,
 type PassageSentenceResult,
} from "./lesson-dictation-model";
import { DictationRoomBar, DictationRoomStep } from "./DictationRoomBar";
import { DictationRoomFrame } from "./DictationRoomFrame";
import { LessonDictationPassagePanel } from "./LessonDictationPassagePanel";
import {
 LessonDictationPlayerBar,
 type LessonDictationEntryStatus,
} from "./LessonDictationPlayerBar";
import { LessonDictationSentenceChips } from "./LessonDictationSentenceChips";
import { LessonDictationReferenceList } from "./LessonDictationReferenceList";
import {
 LessonDictationSentenceEditor,
 type LessonDictationHotkeys,
} from "./LessonDictationSentenceEditor";
import { useDictationTtsPrefetch } from "./useDictationTtsPrefetch";
import { useLessonDictationPlayback } from "./useLessonDictationPlayback";

const AUTO_NEXT_DELAY_MS = 800;

function cancelAutoNextOnUnmount(timer: { current: ReturnType<typeof setTimeout> | undefined }) {
 return () => {
  if (timer.current !== undefined) clearTimeout(timer.current);
 };
}

const draftSchema = z.strictObject({
 sentences: z.array(z.string()),
 mode: z.enum(LessonDictationMode),
 answers: z.array(z.tuple([z.string(), z.string()])),
 passageAnswer: z.string(),
});

function useDictationSession(
 entries: readonly LessonDictationEntry[],
 passageAudio: DictationAudioClip | undefined,
 referenceTitle: string,
 checkedIds: ReadonlySet<string>,
 passageChecked: boolean,
) {
 const defaultMode =
  passageAudio !== undefined && entries.every((entry) => entry.audio === undefined)
   ? LessonDictationMode.Passage
   : LessonDictationMode.Sentence;
 const [activeIndex, setActiveIndex] = useState(0);
 const [mode, setMode] = useState(defaultMode);
 const [answers, setAnswers] = useState<ReadonlyMap<string, string>>(() => new Map());
 const [passageAnswer, setPassageAnswer] = useState("");

 const effectiveIndex = Math.min(Math.max(0, activeIndex), Math.max(0, entries.length - 1));
 const activeEntry = entries[effectiveIndex];
 const playback = useLessonDictationPlayback({
  entries,
  passageAudio,
  activeIndex: effectiveIndex,
  mode,
  onActiveIndexChange: setActiveIndex,
 });
 const { userId, isResolved } = useClientSession();
 const source = `${referenceTitle}:${entries[0]?.id}`;
 const positionKey = userId && entries.length ? `dictation:position:v1:${userId}:${source}` : "";
 const [loadedPosition, setLoadedPosition] = useState("");
 const restorePosition = useEffectEvent(() => {
  if (loadedPosition && loadedPosition !== positionKey) {
   setActiveIndex(0);
   setMode(defaultMode);
   setAnswers(new Map());
   setPassageAnswer("");
  }
  setLoadedPosition(positionKey);
  if (!positionKey) return;
  try {
   const saved = window.localStorage.getItem(positionKey);
   const index = entries.findIndex((entry) => entry.id === saved);
   if (index >= 0) setActiveIndex(index);
   const speed = window.localStorage.getItem(`${positionKey}:rate`);
   const match = DICTATION_PLAYBACK_RATES.find((value) => String(value) === speed);
   if (match !== undefined) playback.changeRate(match);
   const raw = window.localStorage.getItem(`${positionKey}:draft`);
   const draft = raw && decodeJson(raw, draftSchema);
   // Only the hanzi are compared, so a corrected mark or translation keeps the learner's draft.
   if (
    draft &&
    draft.sentences.length === entries.length &&
    entries.every(
     ({ zh }, i) => dictationSentenceKey(zh) === dictationSentenceKey(draft.sentences[i] ?? ""),
    )
   ) {
    setMode(draft.mode);
    setAnswers(new Map(draft.answers));
    setPassageAnswer(draft.passageAnswer);
   }
  } catch {
   // The current sentence and speed remain usable without storage.
  }
 });
 useEffect(() => {
  if (!isResolved) return;
  const frame = window.requestAnimationFrame(() => restorePosition());
  return () => window.cancelAnimationFrame(frame);
 }, [isResolved, positionKey]);
 const activeId = activeEntry?.id;
 useEffect(() => {
  if (!positionKey || loadedPosition !== positionKey || !activeId) return;
  try {
   window.localStorage.setItem(positionKey, activeId);
   window.localStorage.setItem(`${positionKey}:rate`, String(playback.rate));
  } catch {
   // Keep dictation available when storage is full.
  }
 }, [activeId, loadedPosition, playback.rate, positionKey]);

 const ready = isResolved && positionKey === loadedPosition;
 const pending = [...answers].filter(([id, value]) => value.trim() !== "" && !checkedIds.has(id));
 const passageDraft = passageChecked ? "" : passageAnswer;
 const hasDraft = pending.length > 0 || passageDraft.trim() !== "";
 const saveDraft = useEffectEvent(() => {
  const key = `${positionKey}:draft`;
  try {
   if (!hasDraft) {
    window.localStorage.removeItem(key);
    return;
   }
   const encoded = encodeJson(
    {
     sentences: entries.map((entry) => entry.zh),
     mode,
     answers: pending,
     passageAnswer: passageDraft,
    },
    draftSchema,
   );
   if (encoded) window.localStorage.setItem(key, encoded);
  } catch {
   // The navigation guard still protects drafts when storage is unavailable.
  }
 });
 useEffect(() => {
  if (ready && positionKey) saveDraft();
 }, [ready, positionKey, answers, checkedIds, mode, passageDraft]);
 useUnsavedDraftGuard(hasDraft);
 return {
  ready,
  activeEntry,
  effectiveIndex,
  setActiveIndex,
  playback,
  mode,
  setMode,
  answers,
  setAnswers,
  passageAnswer,
  setPassageAnswer,
 };
}

/**
 * The dictation practice itself: transport over the textbook recording (or TTS
 * when a sentence has none), sentence chips, the answer box with a character
 * diff, whole-passage mode and the text revealed as sentences are checked.
 * Remount it with a new `key` to start a different set of entries.
 */
export function DictationPracticeSurface({
 entries,
 passageAudio,
 referenceTitle,
 onAttempt,
}: {
 entries: readonly LessonDictationEntry[];
 passageAudio?: DictationAudioClip;
 referenceTitle: string;
 onAttempt?: (attempt: DictationAttempt) => void;
}) {
 const t = useTranslations("Dictation.lesson");
 const tts = useSharedMandarinTts();
 const [attempts, setAttempts] = useState<ReadonlyMap<string, DictationAttempt>>(() => new Map());
 const [attemptCounts, setAttemptCounts] = useState<ReadonlyMap<string, number>>(() => new Map());
 const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(() => new Set());
 const [hintVisible, setHintVisible] = useState(false);
 const [editCaret, setEditCaret] = useState<number | null>(null);
 const autoNextRef = useRef<ReturnType<typeof setTimeout>>(undefined);
 const [passageResults, setPassageResults] = useState<readonly PassageSentenceResult[]>([]);
 const {
  ready,
  activeEntry,
  effectiveIndex,
  setActiveIndex,
  playback,
  mode,
  setMode,
  answers,
  setAnswers,
  passageAnswer,
  setPassageAnswer,
 } = useDictationSession(
  entries,
  passageAudio,
  referenceTitle,
  checkedIds,
  passageResults.length > 0,
 );

 const { selectedVoiceName, loadVoices, rate } = tts;
 const voice = selectedVoiceName || DEFAULT_MANDARIN_VOICE;
 const ttsPrefetch = useDictationTtsPrefetch({ entries, voice, rate });

 const upcoming =
  playback.usesRecording && mode === LessonDictationMode.Passage
   ? []
   : entries.slice(effectiveIndex, effectiveIndex + 4).filter((entry) => !entry.audio);
 const upcomingKey = upcoming.length ? JSON.stringify(upcoming.map((entry) => entry.zh)) : "";
 const prepareUpcoming = useEffectEvent(() => {
  for (const text of upcoming.flatMap((entry) => splitSpeechSegments([entry.zh]))) {
   void prefetchTTSAudio(text, voice, sequenceSynthesisRate(rate)).catch(() => {});
  }
 });
 useEffect(() => {
  if (!ready || !upcomingKey) return;
  if (!selectedVoiceName) void loadVoices();
  else prepareUpcoming();
 }, [ready, rate, selectedVoiceName, loadVoices, upcomingKey]);

 const statusById = useMemo(() => {
  const map = new Map<string, LessonDictationEntryStatus>();
  for (const entry of entries) {
   const passage = passageResults.find((result) => result.entryId === entry.id);
   const attempt = attempts.get(entry.id);
   if (checkedIds.has(entry.id) && attempt) {
    map.set(entry.id, { checked: true, perfect: attempt.score === 100 });
   } else if (passage) {
    map.set(entry.id, { checked: true, perfect: passage.score === 100 });
   }
  }
  return map;
 }, [attempts, checkedIds, entries, passageResults]);

 const scoreById = useMemo(() => {
  const map = new Map<string, number>();
  for (const result of passageResults) map.set(result.entryId, result.score);
  for (const [id, attempt] of attempts) if (checkedIds.has(id)) map.set(id, attempt.score);
  return map;
 }, [attempts, checkedIds, passageResults]);

 const checkedScores = [...scoreById.values()];
 const averageScore =
  checkedScores.length > 0
   ? Math.round(checkedScores.reduce((sum, score) => sum + score, 0) / checkedScores.length)
   : null;

 const cancelAutoNext = () => {
  if (autoNextRef.current !== undefined) clearTimeout(autoNextRef.current);
  autoNextRef.current = undefined;
 };

 useEffect(() => cancelAutoNextOnUnmount(autoNextRef), []);

 const goTo = (index: number, autoplay: boolean) => {
  cancelAutoNext();
  setEditCaret(null);
  if (!entries[index]) return;
  playback.stop();
  setActiveIndex(index);
  setHintVisible(false);
  if (autoplay) playback.playEntry(index);
 };

 const changeMode = (next: LessonDictationMode) => {
  playback.stop();
  setMode(next);
 };

 const checkSentence = () => {
  if (!activeEntry) return;
  const answer = answers.get(activeEntry.id) ?? "";
  if (!answer.trim()) return;
  const attempt = createDictationAttempt(activeEntry.id, activeEntry.zh, answer, null);
  setAttempts((current) => new Map(current).set(activeEntry.id, attempt));
  setAttemptCounts((current) =>
   new Map(current).set(activeEntry.id, (current.get(activeEntry.id) ?? 0) + 1),
  );
  setCheckedIds((current) => new Set(current).add(activeEntry.id));
  onAttempt?.(attempt);
  cancelAutoNext();
  const nextIndex = effectiveIndex + 1;
  if (attempt.score === 100 && entries[nextIndex]) {
   autoNextRef.current = setTimeout(() => goTo(nextIndex, true), AUTO_NEXT_DELAY_MS);
  }
 };

 const editSentence = () => {
  if (!activeEntry) return;
  cancelAutoNext();
  const attempt = attempts.get(activeEntry.id);
  setEditCaret(
   attempt
    ? firstMistakeCaret(buildDictationDiff(activeEntry.zh, attempt.answer), attempt.answer)
    : null,
  );
  setCheckedIds((current) => {
   const next = new Set(current);
   next.delete(activeEntry.id);
   return next;
  });
 };

 const checkPassage = () => {
  if (!passageAnswer.trim()) return;
  playback.stop();
  setPassageResults(scorePassageBySentence(entries, passageAnswer));
 };

 const practiceSentence = (index: number) => {
  setMode(LessonDictationMode.Sentence);
  goTo(index, false);
 };

 const hotkeys: LessonDictationHotkeys = {
  onPrevious: () => goTo(Math.max(0, effectiveIndex - 1), true),
  onNext: () => goTo(Math.min(entries.length - 1, effectiveIndex + 1), true),
  onPlayToggle: playback.togglePlayback,
  onRepeat: playback.replay,
  onStop: playback.stop,
  onToggleLoop:
   mode === LessonDictationMode.Sentence ? playback.toggleLoop : playback.togglePauseAfterSentence,
  onSeekBack: playback.seekBack,
  onSeekForward: playback.seekForward,
  onRateUp: () => playback.stepRate(1),
  onRateDown: () => playback.stepRate(-1),
  onConfirm:
   mode === LessonDictationMode.Passage
    ? checkPassage
    : () => {
       if (!activeEntry) return;
       if (!checkedIds.has(activeEntry.id)) checkSentence();
       else if (attempts.get(activeEntry.id)?.score === 100) {
        goTo(Math.min(entries.length - 1, effectiveIndex + 1), true);
       } else editSentence();
      },
 };

 useListeningHotkeys({ enabled: entries.length > 0, ...hotkeys });

 if (!activeEntry) {
  return (
   <Card variant="section" padding="lg">
    <Typography variant="bodySmall" tone="muted">
     {t("empty")}
    </Typography>
   </Card>
  );
 }

 const activeChecked = checkedIds.has(activeEntry.id);
 const roomStep =
  mode !== LessonDictationMode.Sentence
   ? DictationRoomStep.None
   : !activeChecked
     ? DictationRoomStep.Check
     : attempts.get(activeEntry.id)?.score === 100 && effectiveIndex < entries.length - 1
       ? DictationRoomStep.Next
       : DictationRoomStep.Edit;

 return (
  <DictationRoomFrame
   title={referenceTitle}
   progressLabel={t("roomProgress", { index: effectiveIndex + 1, total: entries.length })}
   onEnter={() => playback.playEntry(effectiveIndex)}
   onExit={playback.stop}
  >
   <LessonDictationPlayerBar
    entries={entries}
    activeIndex={effectiveIndex}
    mode={mode}
    playback={playback}
    ttsPrefetch={ttsPrefetch}
    statusById={statusById}
    onModeChange={changeMode}
    onPrevious={hotkeys.onPrevious}
    onNext={hotkeys.onNext}
   />

   {mode === LessonDictationMode.Sentence ? (
    <LessonDictationSentenceChips
     entries={entries}
     activeIndex={effectiveIndex}
     statusById={statusById}
     averageScore={averageScore}
     onSelect={(index) => goTo(index, true)}
    />
   ) : null}

   <div className="grid min-w-0 flex-1 content-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem] xl:grid-rows-[minmax(max(19rem,calc(100dvh_-_37rem)),auto)]">
    {mode === LessonDictationMode.Sentence ? (
     <Card variant="section" padding="md" className="min-w-0 content-start">
      <LessonDictationSentenceEditor
       key={activeEntry.id}
       entry={activeEntry}
       index={effectiveIndex}
       answer={answers.get(activeEntry.id) ?? ""}
       {...(attempts.has(activeEntry.id) ? { attempt: attempts.get(activeEntry.id) } : {})}
       attemptCount={attemptCounts.get(activeEntry.id) ?? 0}
       isChecked={checkedIds.has(activeEntry.id)}
       hintVisible={hintVisible}
       hotkeys={hotkeys}
       hasNext={effectiveIndex < entries.length - 1}
       editCaret={editCaret}
       onAnswerChange={(value) =>
        setAnswers((current) => new Map(current).set(activeEntry.id, value))
       }
       onCheck={checkSentence}
       onEditAgain={editSentence}
       onNext={hotkeys.onNext}
       onReplay={playback.replay}
       onToggleHint={() => setHintVisible((current) => !current)}
      />
     </Card>
    ) : (
     <LessonDictationPassagePanel
      entries={entries}
      answer={passageAnswer}
      results={passageResults}
      hotkeys={hotkeys}
      onAnswerChange={setPassageAnswer}
      onCheck={checkPassage}
      onEdit={() => setPassageResults([])}
      onPracticeSentence={practiceSentence}
     />
    )}
    {/* The row reaches about the bottom of the screen and the list scrolls inside it, so the page itself does not. */}
    <aside className="relative min-w-0">
     <LessonDictationReferenceList
      title={referenceTitle}
      entries={entries}
      activeIndex={effectiveIndex}
      statusById={statusById}
      scoreById={scoreById}
     />
    </aside>
   </div>
   <DictationRoomBar
    index={effectiveIndex}
    total={entries.length}
    mode={mode}
    playback={playback}
    ttsPrefetch={ttsPrefetch}
    hintVisible={hintVisible}
    step={roomStep}
    canCheck={(answers.get(activeEntry.id) ?? "").trim() !== ""}
    onModeChange={changeMode}
    onPrevious={hotkeys.onPrevious}
    onNext={hotkeys.onNext}
    onToggleHint={() => setHintVisible((current) => !current)}
    onCheck={checkSentence}
    onEdit={editSentence}
   />
  </DictationRoomFrame>
 );
}
