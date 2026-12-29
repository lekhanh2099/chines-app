"use client";

import { useCallback, useState } from "react";
import type { UniversalPipMode } from "@/features/hanzihome/components/review/UniversalAmbientPip";
import { useDocumentPip } from "@/features/hanzihome/hooks/useDocumentPip";

/**
 * Owns the lesson's Document Picture-in-Picture window and its in-app floating
 * fallback, plus which ambient review mode either surface shows.
 */
export function useBusinessChinesePip() {
 const {
  isSupported: isPipSupported,
  isOpen: isPipOpen,
  pipWindow,
  openPip,
  closePip,
 } = useDocumentPip();
 const [isInAppFloatingOpen, setIsInAppFloatingOpen] = useState(false);
 const [pipMode, setPipMode] = useState<UniversalPipMode>("vocab");
 const [dictationSectionId, setDictationSectionId] = useState<string | undefined>(undefined);
 const [practiceScope, setPracticeScope] = useState<string | undefined>(undefined);

 const handleTogglePip = useCallback(
  async (targetMode: UniversalPipMode = "vocab", nextPracticeScope?: string) => {
   setPipMode(targetMode);
   if (targetMode === "practice") {
    setPracticeScope(nextPracticeScope);
   }
   if (isPipOpen) {
    if (
     pipMode === targetMode &&
     (targetMode !== "practice" || practiceScope === nextPracticeScope)
    ) {
     closePip();
    }
    return;
   }
   if (isInAppFloatingOpen) {
    if (
     pipMode === targetMode &&
     (targetMode !== "practice" || practiceScope === nextPracticeScope)
    ) {
     setIsInAppFloatingOpen(false);
    }
    return;
   }
   if (isPipSupported) {
    const win = await openPip({ width: 440, height: 380 });
    if (!win) {
     setIsInAppFloatingOpen(true);
    }
   } else {
    setIsInAppFloatingOpen(true);
   }
  },
  [closePip, isInAppFloatingOpen, isPipOpen, isPipSupported, openPip, pipMode, practiceScope],
 );

 return {
  isPipOpen,
  pipWindow,
  closePip,
  isInAppFloatingOpen,
  setIsInAppFloatingOpen,
  pipMode,
  dictationSectionId,
  setDictationSectionId,
  practiceScope,
  handleTogglePip,
 };
}

export type BusinessChinesePipControls = ReturnType<typeof useBusinessChinesePip>;
