"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { useClientSession } from "@/components/providers/QueryProvider";
import { Card } from "@/components/ui/layout/card";
import { Typography } from "@/components/ui/display/typography";
import type { DictationAttempt } from "@/features/dictation/dictation-session";
import { buildDictationDiff } from "@/features/hanzihome/practice/dictation-comparison";
import { SavedAnswersNotice } from "@/features/hanzihome/practice/saved-answers/SavedAnswersNotice";
import type { DictationAnswers } from "@/features/hanzihome/practice/saved-answers/useDictationAnswers";
import {
 isSameDictationText,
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
} from "./lesson-dictation-model";
import { DictationRoomBar, DictationRoomStep } from "./DictationRoomBar";
import { DictationRoomFrame } from "./DictationRoomFrame";
import { LessonDictationPassagePanel } from "./LessonDictationPassagePanel";
import { LessonDictationPlayerBar } from "./LessonDictationPlayerBar";
import { LessonDictationProgress } from "./LessonDictationProgress";
import { LessonDictationSentenceChips } from "./LessonDictationSentenceChips";
import { LessonDictationReferenceList } from "./LessonDictationReferenceList";
import {
 LessonDictationSentenceEditor,
 type LessonDictationFocus,
 type LessonDictationHotkeys,
} from "./LessonDictationSentenceEditor";
import { useDictationTtsPrefetch } from "./useDictationTtsPrefetch";
import { useDictationWork } from "./useDictationWork";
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
 passageId: string,
 referenceTitle: string,
 { unsaved, restore }: Pick<ReturnType<typeof useDictationWork>, "unsaved" | "restore">,
) {
 const defaultMode =
  passageAudio !== undefined && entries.every((entry) => entry.audio === undefined)
   ? LessonDictationMode.Passage
   : LessonDictationMode.Sentence;
 const [activeIndex, setActiveIndex] = useState(0);
 const [mode, setMode] = useState(defaultMode);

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
   restore(new Map());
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
   if (
    draft &&
    isSameDictationText(
     draft.sentences,
     entries.map(({ zh }) => zh),
    )
   ) {
    setMode(draft.mode);
    const answers = new Map(draft.answers);
    if (draft.passageAnswer) answers.set(passageId, draft.passageAnswer);
    restore(answers);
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
 const hasDraft = unsaved.size > 0;
 const draftKey = JSON.stringify([...unsaved]);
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
     answers: [...unsaved].filter(([id]) => id !== passageId),
     passageAnswer: unsaved.get(passageId) ?? "",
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
 }, [ready, positionKey, draftKey, mode]);
 useUnsavedDraftGuard(hasDraft);
 return {
  ready,
  activeEntry,
  effectiveIndex,
  setActiveIndex,
  playback,
  mode,
  setMode,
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
 passageId = "passage",
 referenceTitle,
 savedAnswers,
 onAttempt,
}: {
 entries: readonly LessonDictationEntry[];
 passageAudio?: DictationAudioClip;
 /** The id of these entries as one text; it must differ from every entry id. */
 passageId?: string;
 referenceTitle: string;
 /** The learner's earlier answers to these entries, to open them again. */
 savedAnswers?: DictationAnswers;
 onAttempt?: (attempt: DictationAttempt) => void;
}) {
 const t = useTranslations("Dictation.lesson");
 const tts = useSharedMandarinTts();
 const [hintVisible, setHintVisible] = useState(false);
 const [focus, setFocus] = useState<LessonDictationFocus>({});
 const autoNextRef = useRef<ReturnType<typeof setTimeout>>(undefined);
 const work = useDictationWork({ entries, passageId, saved: savedAnswers });
 const { ready, activeEntry, effectiveIndex, setActiveIndex, playback, mode, setMode } =
  useDictationSession(entries, passageAudio, passageId, referenceTitle, work);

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

 const cancelAutoNext = () => {
  if (autoNextRef.current !== undefined) clearTimeout(autoNextRef.current);
  autoNextRef.current = undefined;
 };

 useEffect(() => cancelAutoNextOnUnmount(autoNextRef), []);

 const goTo = (index: number, autoplay: boolean) => {
  cancelAutoNext();
  setFocus({});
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
  if (!activeEntry || !work.read(activeEntry.id).answer.trim()) return;
  const attempt = work.checkSentence(activeEntry);
  setFocus({});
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
  const { attempt } = work.read(activeEntry.id);
  setFocus(
   attempt
    ? {
       caret: firstMistakeCaret(buildDictationDiff(activeEntry.zh, attempt.answer), attempt.answer),
      }
    : {},
  );
  work.edit(activeEntry.id);
 };

 const checkPassage = () => {
  if (!work.read(passageId).answer.trim()) return;
  playback.stop();
  work.checkPassage();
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
       const { isChecked, attempt } = work.read(activeEntry.id);
       if (!isChecked) checkSentence();
       else if (attempt?.score === 100) {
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

 const activeItem = work.read(activeEntry.id);
 const roomStep =
  mode !== LessonDictationMode.Sentence
   ? DictationRoomStep.None
   : !activeItem.isChecked
     ? DictationRoomStep.Check
     : activeItem.attempt?.score === 100 && effectiveIndex < entries.length - 1
       ? DictationRoomStep.Next
       : DictationRoomStep.Edit;
 // Guests have nothing saved, so they see neither the switch nor its notes.
 const shownAnswers = savedAnswers?.status === "hidden" ? undefined : savedAnswers;

 return (
  <DictationRoomFrame
   title={referenceTitle}
   progressLabel={t("roomProgress", { index: effectiveIndex + 1, total: entries.length })}
   summary={
    shownAnswers ? (
     <>
      <LessonDictationProgress
       scores={work.scores}
       total={entries.length}
       savedAnswers={shownAnswers}
      />
      <SavedAnswersNotice {...shownAnswers} />
     </>
    ) : null
   }
   onEnter={() => playback.playEntry(effectiveIndex)}
   onExit={playback.stop}
  >
   <LessonDictationPlayerBar
    entries={entries}
    activeIndex={effectiveIndex}
    mode={mode}
    playback={playback}
    ttsPrefetch={ttsPrefetch}
    scores={work.scores}
    onModeChange={changeMode}
    onPrevious={hotkeys.onPrevious}
    onNext={hotkeys.onNext}
   />

   {mode === LessonDictationMode.Sentence ? (
    <LessonDictationSentenceChips
     entries={entries}
     activeIndex={effectiveIndex}
     scores={work.scores}
     savedAnswers={shownAnswers}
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
       item={activeItem}
       hintVisible={hintVisible}
       hotkeys={hotkeys}
       hasNext={effectiveIndex < entries.length - 1}
       focus={focus}
       onAnswerChange={(value) => work.setAnswer(activeEntry.id, value)}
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
      item={work.read(passageId)}
      results={work.passageResults}
      savedAnswers={shownAnswers}
      hotkeys={hotkeys}
      onAnswerChange={(value) => work.setAnswer(passageId, value)}
      onCheck={checkPassage}
      onEdit={() => work.edit(passageId)}
      onPracticeSentence={practiceSentence}
     />
    )}
    {/* The row reaches about the bottom of the screen and the list scrolls inside it, so the page itself does not. */}
    <aside className="relative min-w-0">
     <LessonDictationReferenceList
      title={referenceTitle}
      entries={entries}
      activeIndex={effectiveIndex}
      scores={work.checkedScores}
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
    canCheck={activeItem.answer.trim() !== ""}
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
