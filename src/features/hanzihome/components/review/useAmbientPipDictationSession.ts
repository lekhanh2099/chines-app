"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
 DEFAULT_VIETNAMESE_VOICE,
 useFastMandarinSpeech,
} from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import { recordingClipKey, useRecordingClipPlayer } from "./useRecordingClipPlayer";
import { buildDictationDiff } from "@/features/hanzihome/practice/dictation-comparison";
import {
 SENTENCE_SEEK_SECONDS,
 stepPlaybackRate,
} from "@/features/hanzihome/practice/lesson-dictation/lesson-dictation-model";
import { calculateChineseAccuracy } from "@/features/hanzihome/practice/text-comparison";
import { dictationResponseMs } from "@/features/dictation/dictation-workspace-utils";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import type { AmbientPipDictationCardProps } from "./AmbientPipDictationCard";
import {
 getVocabDisplayMeaning,
 spokenItemPartOfSpeech,
} from "@/features/hanzihome/utils/vocab-item";
import {
 ALL_PIP_DICTATION_SECTION_ID,
 type AttemptResult,
 type DictationMode,
 initialPipDictationMode,
 isPipDictationOtherDeckWord,
 nextPipDictationSpeechRate,
 pipDictationMissedChars,
 pipDictationRequeuePosition,
 pipDictationSectionOptions,
 pipDictationSummaryStats,
 resolvePipDictationSectionId,
 shiftPipDictationAttempts,
 shuffledPipDictationIndices,
 rememberPipDictationMode,
} from "./pip-dictation-utils";
import {
 countVocabWeakness,
 isWeakVocabEntry,
 orderVocabByWeakness,
 readVocabWeaknessSnapshot,
 recordVocabAttempt,
 useVocabWeaknessKey,
 useVocabWeaknessMap,
 vocabWeaknessEntry,
 type VocabWeaknessMap,
} from "./vocab-weakness-store";

const LOOP_GAP_MS = 450;

/**
 * Session order as indexes into the deck order, grown when a word answered wrong is queued again.
 * Only applies while the deck still has `baseLength` items.
 */
type PipDictationQueue = {
 readonly baseLength: number;
 readonly order: readonly number[];
 /** Deck indexes already queued again this session; each word comes back at most once. */
 readonly requeued: readonly number[];
};

const unusedPipDictationQueue: PipDictationQueue = {
 baseLength: -1,
 order: [],
 requeued: [],
};

/** Owns PiP dictation audio playback: recording clips, TTS, play/pause, seek, loop and speed. */
function usePipDictationPlayback({
 currentItem,
 dictationMode,
 isCompleted,
}: {
 currentItem: HanziHomeVocabItem | undefined;
 dictationMode: DictationMode;
 isCompleted: boolean;
}) {
 const [speechRate, setSpeechRate] = useState<number>(1.0);
 const [isLooping, setIsLooping] = useState(false);
 const [isTtsPlaying, setIsTtsPlaying] = useState(false);

 const loopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
 const isLoopingRef = useRef(false);
 const ttsRunRef = useRef(0);

 const { speak, stop: stopSpeech } = useFastMandarinSpeech();
 const {
  isPlaying: isClipPlaying,
  currentSec,
  loadedClipKey,
  playClip,
  resumeClip,
  pauseClip,
  seekClip,
  setClipRate,
  stopClip,
 } = useRecordingClipPlayer();

 const clearLoopTimer = useCallback(() => {
  if (loopTimerRef.current !== null) {
   clearTimeout(loopTimerRef.current);
   loopTimerRef.current = null;
  }
 }, []);

 const stop = useCallback(() => {
  clearLoopTimer();
  ttsRunRef.current += 1;
  setIsTtsPlaying(false);
  stopSpeech();
  stopClip();
 }, [clearLoopTimer, stopClip, stopSpeech]);

 const playCurrentAudioRef = useRef<() => void>(() => {});
 const scheduleLoopIfEnabled = useCallback(() => {
  if (!isLoopingRef.current) return;
  clearLoopTimer();
  loopTimerRef.current = setTimeout(() => {
   loopTimerRef.current = null;
   if (isLoopingRef.current) playCurrentAudioRef.current();
  }, LOOP_GAP_MS);
 }, [clearLoopTimer]);

 /** The textbook recording when the item has one, otherwise Mandarin TTS. */
 const speakHanzi = useCallback(
  (item: HanziHomeVocabItem, rate: number, allowLoop = false, onFinish?: () => void) => {
   clearLoopTimer();
   if (item.recording) {
    ttsRunRef.current += 1;
    setIsTtsPlaying(false);
    stopSpeech();
    playClip(item.recording, rate, allowLoop ? scheduleLoopIfEnabled : onFinish);
    return;
   }
   stopClip();
   if (!item.hanzi) {
    onFinish?.();
    return;
   }
   const run = ttsRunRef.current + 1;
   ttsRunRef.current = run;
   setIsTtsPlaying(true);
   speak(item.hanzi, {
    rate,
    lang: "zh-CN",
    onFinish: () => {
     if (ttsRunRef.current !== run) return;
     setIsTtsPlaying(false);
     if (allowLoop) scheduleLoopIfEnabled();
     onFinish?.();
    },
   });
  },
  [clearLoopTimer, playClip, scheduleLoopIfEnabled, speak, stopClip, stopSpeech],
 );

 const speakVietnamese = useCallback(
  (text: string, rate: number, allowLoop = false, lead = "") => {
   clearLoopTimer();
   stopClip();
   const run = ttsRunRef.current + 1;
   ttsRunRef.current = run;
   setIsTtsPlaying(true);
   const speakText = () =>
    speak(text, {
     rate,
     lang: "vi-VN",
     voice: DEFAULT_VIETNAMESE_VOICE,
     onFinish: () => {
      if (ttsRunRef.current !== run) return;
      setIsTtsPlaying(false);
      if (allowLoop) scheduleLoopIfEnabled();
     },
    });
   if (!lead) {
    speakText();
    return;
   }
   // The part of speech is its own clip, so each meaning keeps its pre-generated voice clip.
   speak(lead, {
    rate,
    lang: "vi-VN",
    voice: DEFAULT_VIETNAMESE_VOICE,
    onFinish: () => {
     if (ttsRunRef.current === run) speakText();
    },
   });
  },
  [clearLoopTimer, scheduleLoopIfEnabled, speak, stopClip],
 );

 const currentRecording = dictationMode !== "vi-to-zh" ? currentItem?.recording : undefined;
 const hasRecording = currentRecording !== undefined;
 const isPlaying = isClipPlaying || isTtsPlaying;
 const durationSec = currentRecording
  ? Math.max(0, currentRecording.endSec - currentRecording.startSec)
  : 0;
 const elapsedSec =
  currentRecording && loadedClipKey === recordingClipKey(currentRecording)
   ? Math.min(currentRecording.endSec, Math.max(currentRecording.startSec, currentSec)) -
     currentRecording.startSec
   : 0;

 const playCurrentAudio = useCallback(() => {
  if (!currentItem) return;
  if (dictationMode === "vi-to-zh") {
   const viMeaning = getVocabDisplayMeaning(currentItem);
   if (viMeaning) {
    speakVietnamese(viMeaning, speechRate, true, spokenItemPartOfSpeech(currentItem));
   }
  } else {
   speakHanzi(currentItem, speechRate, dictationMode !== "meaning-to-zh");
  }
 }, [currentItem, dictationMode, speakHanzi, speakVietnamese, speechRate]);

 useEffect(() => {
  playCurrentAudioRef.current = playCurrentAudio;
 }, [playCurrentAudio]);

 const playSecondaryAudio = useCallback(() => {
  if (!currentItem) return;
  if (dictationMode === "vi-to-zh") {
   speakHanzi(currentItem, speechRate, false);
  } else {
   const viMeaning = getVocabDisplayMeaning(currentItem);
   if (viMeaning) {
    speakVietnamese(viMeaning, speechRate, false, spokenItemPartOfSpeech(currentItem));
   }
  }
 }, [currentItem, dictationMode, speakHanzi, speakVietnamese, speechRate]);

 const handleTogglePlayback = useCallback(() => {
  if (!currentItem || isCompleted) return;
  if (currentRecording) {
   if (isClipPlaying) {
    clearLoopTimer();
    pauseClip();
    return;
   }
   clearLoopTimer();
   ttsRunRef.current += 1;
   setIsTtsPlaying(false);
   stopSpeech();
   resumeClip(
    currentRecording,
    speechRate,
    dictationMode !== "meaning-to-zh" ? scheduleLoopIfEnabled : undefined,
   );
   return;
  }
  if (isTtsPlaying) {
   stop();
   return;
  }
  playCurrentAudio();
 }, [
  clearLoopTimer,
  currentItem,
  currentRecording,
  dictationMode,
  isClipPlaying,
  isCompleted,
  isTtsPlaying,
  pauseClip,
  playCurrentAudio,
  resumeClip,
  scheduleLoopIfEnabled,
  speechRate,
  stop,
  stopSpeech,
 ]);

 const handleSeekBack = useCallback(() => {
  if (!currentRecording) return;
  seekClip(currentRecording, -SENTENCE_SEEK_SECONDS);
 }, [currentRecording, seekClip]);

 const handleSeekForward = useCallback(() => {
  if (!currentRecording) return;
  seekClip(currentRecording, SENTENCE_SEEK_SECONDS);
 }, [currentRecording, seekClip]);

 const handleToggleLoop = useCallback(() => {
  setIsLooping((prev) => {
   const next = !prev;
   isLoopingRef.current = next;
   if (!next) clearLoopTimer();
   return next;
  });
 }, [clearLoopTimer]);

 const handleCycleRate = useCallback(() => {
  setSpeechRate((prev) => {
   const next = nextPipDictationSpeechRate(prev);
   setClipRate(next);
   return next;
  });
 }, [setClipRate]);

 const handleStepRate = useCallback(
  (direction: number) => {
   setSpeechRate((prev) => {
    const next = stepPlaybackRate(prev, direction);
    setClipRate(next);
    return next;
   });
  },
  [setClipRate],
 );

 return {
  speechRate,
  isLooping,
  isPlaying,
  hasRecording,
  elapsedSec,
  durationSec,
  speak,
  speakHanzi,
  stop,
  playCurrentAudio,
  playSecondaryAudio,
  handleTogglePlayback,
  handleSeekBack,
  handleSeekForward,
  handleToggleLoop,
  handleCycleRate,
  handleStepRate,
 };
}

/**
 * Owns the PiP dictation deck: retry-mistakes and weak-only subsets, weak-first or shuffled order, and
 * words answered wrong queued again later in the session.
 */
function usePipDictationDeck({
 items,
 sectionScopedItems,
 isWordDictation,
}: {
 items: readonly HanziHomeVocabItem[];
 sectionScopedItems: readonly HanziHomeVocabItem[];
 isWordDictation: boolean;
}) {
 const [mistakesItems, setMistakesItems] = useState<readonly HanziHomeVocabItem[] | null>(null);
 const [shuffledIndices, setShuffledIndices] = useState<readonly number[] | null>(null);
 const [isWeakOnly, setIsWeakOnly] = useState(false);
 const [queue, setQueue] = useState<PipDictationQueue>(unusedPipDictationQueue);
 // The grading as of session start: the order and the "hay sai" tags stay put while new answers are recorded.
 const weaknessKey = useVocabWeaknessKey();
 const [sessionWeakness, setSessionWeakness] = useState<VocabWeaknessMap>(() =>
  readVocabWeaknessSnapshot(weaknessKey),
 );
 const weaknessMap = useVocabWeaknessMap();

 const weakWordCount = useMemo(
  () => (isWordDictation ? countVocabWeakness(sectionScopedItems, weaknessMap).weak : 0),
  [isWordDictation, sectionScopedItems, weaknessMap],
 );

 const baseItems = useMemo<readonly HanziHomeVocabItem[]>(() => {
  if (mistakesItems) return mistakesItems;
  if (!isWeakOnly || !isWordDictation) return sectionScopedItems;
  const weakItems = sectionScopedItems.filter((item) =>
   isWeakVocabEntry(vocabWeaknessEntry(sessionWeakness, item.hanzi)),
  );
  return weakItems.length > 0 ? weakItems : sectionScopedItems;
 }, [isWeakOnly, isWordDictation, mistakesItems, sectionScopedItems, sessionWeakness]);

 // Shuffled when asked, otherwise book order with the weak words first.
 const orderedItems = useMemo<readonly HanziHomeVocabItem[]>(() => {
  if (shuffledIndices && shuffledIndices.length === baseItems.length) {
   return shuffledIndices.map((idx) => baseItems[idx] ?? baseItems[0]);
  }
  return isWordDictation ? orderVocabByWeakness(baseItems, sessionWeakness) : baseItems;
 }, [baseItems, isWordDictation, sessionWeakness, shuffledIndices]);

 const isQueueCurrent = queue.baseLength === orderedItems.length;
 const queueOrder = useMemo<readonly number[]>(
  () =>
   isQueueCurrent ? queue.order : Array.from({ length: orderedItems.length }, (_, index) => index),
  [isQueueCurrent, orderedItems.length, queue.order],
 );
 const requeuedIndexes = useMemo<readonly number[]>(
  () => (isQueueCurrent ? queue.requeued : []),
  [isQueueCurrent, queue.requeued],
 );

 const activeItems = useMemo<readonly HanziHomeVocabItem[]>(
  () => queueOrder.map((idx) => orderedItems[idx] ?? orderedItems[0]),
  [orderedItems, queueOrder],
 );
 const deckHanzi = useMemo(() => new Set(items.map((item) => item.hanzi)), [items]);

 /** Where the word at `currentIndex` comes back after a wrong answer; -1 once it already has. */
 const requeuePositionAfter = useCallback(
  (currentIndex: number) => {
   const deckIndex = queueOrder[currentIndex];
   if (!isWordDictation || deckIndex === undefined || requeuedIndexes.includes(deckIndex)) {
    return -1;
   }
   return pipDictationRequeuePosition(currentIndex, queueOrder.length);
  },
  [isWordDictation, queueOrder, requeuedIndexes],
 );

 /** Queues the word at `currentIndex` again at queue position `position`. */
 const requeueAt = useCallback(
  (currentIndex: number, position: number) => {
   const deckIndex = queueOrder[currentIndex];
   if (deckIndex === undefined) return;
   setQueue({
    baseLength: orderedItems.length,
    order: [...queueOrder.slice(0, position), deckIndex, ...queueOrder.slice(position)],
    requeued: [...requeuedIndexes, deckIndex],
   });
  },
  [orderedItems.length, queueOrder, requeuedIndexes],
 );

 /** A fresh deck: the latest grading, book order (weak first), nothing queued again. */
 const resetDeck = useCallback((nextMistakesItems: readonly HanziHomeVocabItem[] | null) => {
  setMistakesItems(nextMistakesItems);
  setShuffledIndices(null);
  setQueue(unusedPipDictationQueue);
  setSessionWeakness(readVocabWeaknessSnapshot());
 }, []);

 const toggleShuffle = useCallback(() => {
  setShuffledIndices((prev) =>
   prev !== null ? null : shuffledPipDictationIndices(baseItems.length),
  );
  setQueue(unusedPipDictationQueue);
  setSessionWeakness(readVocabWeaknessSnapshot());
 }, [baseItems.length]);

 const toggleWeakOnly = useCallback(() => {
  setIsWeakOnly((prev) => !prev);
 }, []);

 return {
  activeItems,
  deckHanzi,
  sessionWeakness,
  weakWordCount,
  isWeakOnly,
  isRetryingMistakes: mistakesItems !== null,
  isShuffled: shuffledIndices !== null,
  requeuePositionAfter,
  requeueAt,
  resetDeck,
  toggleShuffle,
  toggleWeakOnly,
 };
}

/** Owns the PiP dictation session: word order, answer/check state, attempts and playback. */
export function useAmbientPipDictationSession({
 items,
 initialMode,
 isSentenceDictation = false,
 syncedSectionId,
}: {
 items: AmbientPipDictationCardProps["items"];
 initialMode: AmbientPipDictationCardProps["initialMode"];
 isSentenceDictation?: boolean;
 syncedSectionId?: string;
}) {
 const sectionOptions = useMemo(
  () => (isSentenceDictation ? pipDictationSectionOptions(items) : []),
  [isSentenceDictation, items],
 );
 const [selectedSectionId, setSelectedSectionId] = useState<string>(() =>
  resolvePipDictationSectionId(syncedSectionId, sectionOptions),
 );
 const activeSectionId = resolvePipDictationSectionId(selectedSectionId, sectionOptions);

 const [dictationMode, setDictationMode] = useState<DictationMode>(() =>
  initialPipDictationMode(initialMode),
 );
 const [currentIndex, setCurrentIndex] = useState(0);
 const [answer, setAnswer] = useState("");
 const [isChecked, setIsChecked] = useState(false);
 const [attempt, setAttempt] = useState<AttemptResult | null>(null);
 const [sessionAttempts, setSessionAttempts] = useState<Map<number, AttemptResult>>(
  () => new Map(),
 );
 const [isCompleted, setIsCompleted] = useState(false);
 const [isAutoSpeak, setIsAutoSpeak] = useState(true);
 const [showHint, setShowHint] = useState(false);

 const startTimeRef = useRef<number | null>(null);
 const hintUsedRef = useRef(false);
 const autoNextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
 const inputRef = useRef<HTMLInputElement>(null);

 const sectionScopedItems = useMemo<readonly HanziHomeVocabItem[]>(() => {
  if (!isSentenceDictation || activeSectionId === ALL_PIP_DICTATION_SECTION_ID) {
   return items;
  }
  const filtered = items.filter((item) => item.dictationSectionId === activeSectionId);
  return filtered.length > 0 ? filtered : items;
 }, [activeSectionId, isSentenceDictation, items]);

 const isWordDictation = !isSentenceDictation;
 const deck = usePipDictationDeck({ items, sectionScopedItems, isWordDictation });
 const {
  activeItems,
  deckHanzi,
  sessionWeakness,
  requeuePositionAfter,
  requeueAt,
  resetDeck,
  toggleShuffle,
  toggleWeakOnly,
 } = deck;

 const totalCount = activeItems.length;
 const currentItem = activeItems[currentIndex] ?? activeItems[0];
 const isCurrentWordWeak =
  isWordDictation && currentItem !== undefined
   ? isWeakVocabEntry(vocabWeaknessEntry(sessionWeakness, currentItem.hanzi))
   : false;
 const doneCount = isCompleted ? totalCount : sessionAttempts.size;

 const playback = usePipDictationPlayback({
  currentItem,
  dictationMode,
  isCompleted,
 });
 const { speakHanzi, speechRate, stop } = playback;

 const cancelAutoNext = useCallback(() => {
  if (autoNextTimerRef.current !== null) {
   clearTimeout(autoNextTimerRef.current);
   autoNextTimerRef.current = null;
  }
 }, []);

 const focusInput = useCallback(() => {
  inputRef.current?.focus({ preventScroll: true });
 }, []);

 /** Clears the answer, result and hint for a fresh card. */
 const resetCard = useCallback(() => {
  setAnswer("");
  setIsChecked(false);
  setAttempt(null);
  setShowHint(false);
  startTimeRef.current = null;
  hintUsedRef.current = false;
 }, []);

 const handleSelectDictationMode = useCallback(
  (mode: DictationMode) => {
   cancelAutoNext();
   stop();
   rememberPipDictationMode(mode);
   setDictationMode(mode);
   resetCard();
   focusInput();
  },
  [cancelAutoNext, focusInput, resetCard, stop],
 );

 const handleNext = useCallback(() => {
  if (totalCount === 0) return;
  cancelAutoNext();
  stop();

  if (currentIndex >= totalCount - 1) {
   setIsCompleted(true);
   return;
  }

  setCurrentIndex((prev) => prev + 1);
  resetCard();
  focusInput();
 }, [cancelAutoNext, currentIndex, focusInput, resetCard, stop, totalCount]);

 const handlePrev = useCallback(() => {
  if (totalCount === 0) return;
  cancelAutoNext();
  stop();

  if (isCompleted) {
   setIsCompleted(false);
   setCurrentIndex(totalCount - 1);
   return;
  }

  setCurrentIndex((prev) => Math.max(0, prev - 1));
  resetCard();
  focusInput();
 }, [cancelAutoNext, focusInput, isCompleted, resetCard, stop, totalCount]);

 const handleAnswerChange = (value: string) => {
  if (isChecked) {
   cancelAutoNext();
   setIsChecked(false);
   setAttempt(null);
   startTimeRef.current = Date.now();
  } else if (startTimeRef.current === null && value.trim().length > 0) {
   startTimeRef.current = Date.now();
  }
  setAnswer(value);
 };

 const handleCheck = useCallback(() => {
  if (!currentItem) return;
  if (!answer.trim()) return;

  const now = Date.now();
  const responseMs = dictationResponseMs(now, startTimeRef.current ?? undefined);
  const score = calculateChineseAccuracy(currentItem.hanzi, answer);
  const diff = buildDictationDiff(currentItem.hanzi, answer);

  const result: AttemptResult = { score, responseMs, diff };
  setAttempt(result);
  setIsChecked(true);

  // Silent grading: only the first check of a card counts, not edits re-checked afterwards.
  const isFirstCheck = !sessionAttempts.has(currentIndex);
  const requeuePosition = isFirstCheck && score < 100 ? requeuePositionAfter(currentIndex) : -1;
  if (isWordDictation && isFirstCheck) {
   recordVocabAttempt({
    hanzi: currentItem.hanzi,
    score,
    // No recorded start time reads as not slow.
    responseMs: responseMs ?? 0,
    usedHint: hintUsedRef.current,
    missedChars: pipDictationMissedChars(diff),
    confusedWithOtherWord: isPipDictationOtherDeckWord(answer, currentItem.hanzi, deckHanzi),
   });
  }
  if (requeuePosition >= 0) requeueAt(currentIndex, requeuePosition);

  setSessionAttempts((prev) => {
   const next = new Map(prev);
   next.set(currentIndex, result);
   return requeuePosition >= 0 ? shiftPipDictationAttempts(next, requeuePosition) : next;
  });

  focusInput();
  // Only "Nghe Trung" played the Chinese before checking; the other modes read the answer now,
  // and a right answer moves on once it has been heard.
  const speaksAnswer = dictationMode !== "zh-to-zh" && isAutoSpeak;
  const goToNextWhenCorrect = () => {
   if (score !== 100 || totalCount <= 1) return;
   cancelAutoNext();
   autoNextTimerRef.current = setTimeout(handleNext, speaksAnswer ? 500 : 1200);
  };
  if (speaksAnswer) {
   speakHanzi(currentItem, speechRate, false, goToNextWhenCorrect);
  } else {
   goToNextWhenCorrect();
  }
 }, [
  answer,
  cancelAutoNext,
  currentItem,
  currentIndex,
  deckHanzi,
  dictationMode,
  focusInput,
  handleNext,
  isAutoSpeak,
  isWordDictation,
  requeueAt,
  requeuePositionAfter,
  sessionAttempts,
  speakHanzi,
  speechRate,
  totalCount,
 ]);

 const handleEditAgain = useCallback(() => {
  cancelAutoNext();
  setIsChecked(false);
  setAttempt(null);
  startTimeRef.current = Date.now();
  focusInput();
 }, [cancelAutoNext, focusInput]);

 const handleToggleShuffle = useCallback(() => {
  cancelAutoNext();
  stop();
  toggleShuffle();
  setCurrentIndex(0);
  setSessionAttempts(new Map());
  resetCard();
 }, [cancelAutoNext, resetCard, stop, toggleShuffle]);

 const handleToggleAutoSpeak = useCallback(() => {
  setIsAutoSpeak((prev) => !prev);
 }, []);

 const handleToggleHint = useCallback(() => {
  if (!showHint) hintUsedRef.current = true;
  setShowHint(!showHint);
 }, [showHint]);

 const summaryStats = useMemo(
  () => pipDictationSummaryStats(activeItems, sessionAttempts),
  [activeItems, sessionAttempts],
 );

 const restartSession = useCallback(
  (nextMistakesItems: readonly HanziHomeVocabItem[] | null) => {
   cancelAutoNext();
   stop();
   resetDeck(nextMistakesItems);
   setSessionAttempts(new Map());
   setIsCompleted(false);
   setCurrentIndex(0);
   resetCard();
  },
  [cancelAutoNext, resetCard, resetDeck, stop],
 );

 const handleRetryMistakes = useCallback(() => {
  if (summaryStats.mistakes.length === 0) return;
  restartSession(summaryStats.mistakes);
 }, [restartSession, summaryStats.mistakes]);

 const handleRestartAll = useCallback(() => {
  restartSession(null);
 }, [restartSession]);

 const handleToggleWeakOnly = useCallback(() => {
  toggleWeakOnly();
  restartSession(null);
  focusInput();
 }, [focusInput, restartSession, toggleWeakOnly]);

 const handleSelectSection = useCallback(
  (sectionId: string) => {
   const nextSectionId = resolvePipDictationSectionId(sectionId, sectionOptions);
   if (nextSectionId === activeSectionId) return;
   setSelectedSectionId(nextSectionId);
   restartSession(null);
   focusInput();
  },
  [activeSectionId, focusInput, restartSession, sectionOptions],
 );

 return {
  ...playback,
  dictationMode,
  sectionOptions,
  selectedSectionId: activeSectionId,
  allSectionItemCount: items.length,
  currentIndex,
  answer,
  isChecked,
  attempt,
  isCompleted,
  isAutoSpeak,
  showHint,
  inputRef,
  isRetryingMistakes: deck.isRetryingMistakes,
  isShuffled: deck.isShuffled,
  isWeakOnly: deck.isWeakOnly,
  weakWordCount: deck.weakWordCount,
  isCurrentWordWeak,
  doneCount,
  activeItems,
  totalCount,
  currentItem,
  cancelAutoNext,
  handleSelectDictationMode,
  handleSelectSection,
  handleNext,
  handlePrev,
  handleAnswerChange,
  handleCheck,
  handleEditAgain,
  handleToggleShuffle,
  handleToggleAutoSpeak,
  handleToggleHint,
  handleToggleWeakOnly,
  summaryStats,
  handleRetryMistakes,
  handleRestartAll,
 };
}

export type AmbientPipDictationSession = ReturnType<typeof useAmbientPipDictationSession>;
