"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getCachedAudio } from "@/lib/audio/tts-cache";
import { recordTtsCacheRead } from "@/lib/storage/storage-persistence";
import type { useSharedMandarinTts } from "@/features/speech/MandarinTtsProvider";

export function useTtsAudioPreview(
 generateAudio: ReturnType<typeof useSharedMandarinTts>["generateAudio"],
 onGenerationError: () => void,
) {
 const [audioUrl, setAudioUrl] = useState("");
 const [isGenerating, setIsGenerating] = useState(false);
 const audioUrlRef = useRef("");
 const mountedRef = useRef(true);
 const requestRef = useRef(0);

 useEffect(() => {
  mountedRef.current = true;
  return () => {
   mountedRef.current = false;
   requestRef.current += 1;
   if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
   audioUrlRef.current = "";
  };
 }, []);

 const prepareAudio = useCallback(
  async (text: string, cachedKey = "") => {
   if (!mountedRef.current) return false;
   const request = ++requestRef.current;
   if (!cachedKey) setIsGenerating(true);
   try {
    const blob = cachedKey ? await getCachedAudio(cachedKey) : await generateAudio(text);
    if (!mountedRef.current || requestRef.current !== request) return false;
    if (cachedKey) recordTtsCacheRead(Boolean(blob));
    if (!blob) {
     if (!cachedKey) onGenerationError();
     return false;
    }
    const nextUrl = URL.createObjectURL(blob);
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = nextUrl;
    setAudioUrl(nextUrl);
    return true;
   } catch {
    if (!cachedKey && mountedRef.current && requestRef.current === request) onGenerationError();
    return false;
   } finally {
    if (mountedRef.current && requestRef.current === request) setIsGenerating(false);
   }
  },
  [generateAudio, onGenerationError],
 );

 const clearPreview = useCallback(() => {
  requestRef.current += 1;
  if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
  audioUrlRef.current = "";
  setAudioUrl("");
  setIsGenerating(false);
 }, []);

 return { audioUrl, isGenerating, prepareAudio, clearPreview };
}
