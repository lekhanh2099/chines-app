"use client";

import { useCallback, useRef } from "react";
import type { Dispatch, SetStateAction } from "react";

import { loadTTSAudio } from "./tts-audio-request";
import { DEFAULT_MANDARIN_VOICE } from "./tts-contract";
import type { TTSState } from "./tts-contract";
import type { useTTSVoices } from "./useTTSVoices";

type TTSVoices = ReturnType<typeof useTTSVoices>;

/** Synthesizes (or reads cached) audio for preview or saving without playing it. */
export function useTTSAudioGeneration({
 loadVoices,
 selectedVoiceName,
 rate,
 setState,
}: {
 loadVoices: TTSVoices["loadVoices"];
 selectedVoiceName: TTSVoices["selectedVoiceName"];
 rate: number;
 setState: Dispatch<SetStateAction<TTSState>>;
}) {
 const generationAbortControllerRef = useRef<AbortController>(null);

 const generateAudio = useCallback(
  async (text: string): Promise<Blob | null> => {
   const normalizedText = text.trim();
   if (!normalizedText) {
    setState((current) => ({
     ...current,
     error: null,
    }));
    return null;
   }

   generationAbortControllerRef.current?.abort();
   const controller = new AbortController();
   generationAbortControllerRef.current = controller;

   try {
    const voiceName =
     selectedVoiceName || (await loadVoices())[0]?.shortName || DEFAULT_MANDARIN_VOICE;
    if (controller.signal.aborted) return null;
    const blob = await loadTTSAudio(normalizedText, voiceName, rate, controller);
    if (controller.signal.aborted) return null;
    setState((current) => ({ ...current, error: null }));
    return blob;
   } catch (error) {
    if (controller.signal.aborted) return null;
    setState((current) => ({
     ...current,
     error: error instanceof Error ? error.message : "Không tạo được audio Mandarin.",
    }));
    return null;
   } finally {
    if (generationAbortControllerRef.current === controller) {
     generationAbortControllerRef.current = null;
    }
   }
  },
  [loadVoices, rate, selectedVoiceName, setState],
 );

 return { generateAudio, generationAbortControllerRef };
}
