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
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import {
 ALL_PIP_DICTATION_SECTION_ID,
 type AttemptResult,
 type DictationMode,
 initialPipDictationMode,
 nextPipDictationSpeechRate,
 pipDictationSectionOptions,
 pipDictationSummaryStats,
 resolvePipDictationSectionId,
 shuffledPipDictationIndices,
 rememberPipDictationMode,
} from "./pip-dictation-utils";

const LOOP_GAP_MS = 450;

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
  (item: HanziHomeVocabItem, rate: number, allowLoop = false) => {
   clearLoopTimer();
   if (item.recording) {
    ttsRunRef.current += 1;
    setIsTtsPlaying(false);
    stopSpeech();
    playClip(item.recording, rate, allowLoop ? scheduleLoopIfEnabled : undefined);
    return;
   }
   stopClip();
   if (!item.hanzi) return;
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
    },
   });
  },
  [clearLoopTimer, playClip, scheduleLoopIfEnabled, speak, stopClip, stopSpeech],
 );

 const speakVietnamese = useCallback(
  (text: string, rate: number, allowLoop = false) => {
   clearLoopTimer();
   stopClip();
   const run = ttsRunRef.current + 1;
   ttsRunRef.current = run;
   setIsTtsPlaying(true);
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
    speakVietnamese(viMeaning, speechRate, true);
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
    speakVietnamese(viMeaning, speechRate, false);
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
 const [mistakesItems, setMistakesItems] = useState<readonly HanziHomeVocabItem[] | null>(null);
 const [shuffledIndices, setShuffledIndices] = useState<readonly number[] | null>(null);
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
 const autoNextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
 const inputRef = useRef<HTMLInputElement>(null);

 const sectionScopedItems = useMemo<readonly HanziHomeVocabItem[]>(() => {
  if (!isSentenceDictation || activeSectionId === ALL_PIP_DICTATION_SECTION_ID) {
   return items;
  }
  const filtered = items.filter((item) => item.dictationSectionId === activeSectionId);
  return filtered.length > 0 ? filtered : items;
 }, [activeSectionId, isSentenceDictation, items]);

 const isRetryingMistakes = mistakesItems !== null;
 const baseItems = mistakesItems ?? sectionScopedItems;
 const isShuffled = shuffledIndices !== null;

 const activeItems = useMemo<readonly HanziHomeVocabItem[]>(() => {
  if (shuffledIndices && shuffledIndices.length === baseItems.length) {
   return shuffledIndices.map((idx) => baseItems[idx] ?? baseItems[0]);
  }
  return baseItems;
 }, [baseItems, shuffledIndices]);

 const totalCount = activeItems.length;
 const currentItem = activeItems[currentIndex] ?? activeItems[0];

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

 const handleSelectDictationMode = useCallback(
  (mode: DictationMode) => {
   cancelAutoNext();
   stop();
   rememberPipDictationMode(mode);
   setDictationMode(mode);
   setAnswer("");
   setIsChecked(false);
   setAttempt(null);
   setShowHint(false);
   startTimeRef.current = null;
   focusInput();
  },
  [cancelAutoNext, focusInput, stop],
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
  setAnswer("");
  setIsChecked(false);
  setAttempt(null);
  setShowHint(false);
  startTimeRef.current = null;
  focusInput();
 }, [cancelAutoNext, currentIndex, focusInput, stop, totalCount]);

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
  setAnswer("");
  setIsChecked(false);
  setAttempt(null);
  setShowHint(false);
  startTimeRef.current = null;
  focusInput();
 }, [cancelAutoNext, focusInput, isCompleted, stop, totalCount]);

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

  setSessionAttempts((prev) => {
   const next = new Map(prev);
   next.set(currentIndex, result);
   return next;
  });

  focusInput();
  // Meaning mode never speaks before checking, so the answer is revealed by ear only now.
  if (dictationMode === "meaning-to-zh" && isAutoSpeak) {
   speakHanzi(currentItem, speechRate, false);
  }

  if (score === 100 && totalCount > 1) {
   cancelAutoNext();
   autoNextTimerRef.current = setTimeout(handleNext, 1200);
  }
 }, [
  answer,
  cancelAutoNext,
  currentItem,
  currentIndex,
  dictationMode,
  focusInput,
  handleNext,
  isAutoSpeak,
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
  setShuffledIndices((prev) => {
   if (prev !== null) {
    return null;
   }
   return shuffledPipDictationIndices(baseItems.length);
  });
  setCurrentIndex(0);
  setSessionAttempts(new Map());
  setAnswer("");
  setIsChecked(false);
  setAttempt(null);
  setShowHint(false);
  startTimeRef.current = null;
 }, [baseItems.length, cancelAutoNext, stop]);

 const handleToggleAutoSpeak = useCallback(() => {
  setIsAutoSpeak((prev) => !prev);
 }, []);

 const handleToggleHint = useCallback(() => {
  setShowHint((prev) => !prev);
 }, []);

 const summaryStats = useMemo(
  () => pipDictationSummaryStats(activeItems, sessionAttempts),
  [activeItems, sessionAttempts],
 );

 const restartSession = useCallback(
  (nextMistakesItems: readonly HanziHomeVocabItem[] | null) => {
   cancelAutoNext();
   stop();
   setMistakesItems(nextMistakesItems);
   setShuffledIndices(null);
   setSessionAttempts(new Map());
   setIsCompleted(false);
   setCurrentIndex(0);
   setAnswer("");
   setIsChecked(false);
   setAttempt(null);
   setShowHint(false);
   startTimeRef.current = null;
  },
  [cancelAutoNext, stop],
 );

 const handleRetryMistakes = useCallback(() => {
  if (summaryStats.mistakes.length === 0) return;
  restartSession(summaryStats.mistakes);
 }, [restartSession, summaryStats.mistakes]);

 const handleRestartAll = useCallback(() => {
  restartSession(null);
 }, [restartSession]);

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
  isRetryingMistakes,
  isShuffled,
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
  summaryStats,
  handleRetryMistakes,
  handleRestartAll,
 };
}

export type AmbientPipDictationSession = ReturnType<typeof useAmbientPipDictationSession>;
