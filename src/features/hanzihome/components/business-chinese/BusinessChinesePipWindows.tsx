"use client";

import { createPortal } from "react-dom";
import {
 UniversalAmbientPip,
 type UniversalAmbientPipProps,
} from "@/features/hanzihome/components/review/UniversalAmbientPip";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";

/** Renders the ambient review deck into the PiP window, or the in-app floating fallback. */
export function BusinessChinesePipWindows({
 pip,
 lessonTitle,
 vocabItems,
 sentenceDictationItems,
 grammarItems,
 practiceItems,
}: {
 pip: BusinessChinesePipControls;
 lessonTitle: string;
 vocabItems: UniversalAmbientPipProps["vocabItems"];
 sentenceDictationItems: UniversalAmbientPipProps["sentenceDictationItems"];
 grammarItems: UniversalAmbientPipProps["grammarItems"];
 practiceItems: UniversalAmbientPipProps["practiceItems"];
}) {
 const {
  isPipOpen,
  pipWindow,
  closePip,
  isInAppFloatingOpen,
  setIsInAppFloatingOpen,
  pipMode,
  dictationSectionId,
  practiceScope,
 } = pip;
 return (
  <>
   {isPipOpen && pipWindow
    ? createPortal(
       <UniversalAmbientPip
        key={pipMode}
        initialMode={pipMode}
        lessonTitle={lessonTitle}
        vocabItems={vocabItems}
        sentenceDictationItems={sentenceDictationItems}
        initialSentenceSectionId={dictationSectionId}
        grammarItems={grammarItems}
        practiceItems={practiceItems}
        initialPracticeScope={practiceScope}
        onClose={closePip}
        portalContainer={pipWindow.document.body}
       />,
       pipWindow.document.body,
      )
    : null}
   {isInAppFloatingOpen ? (
    <UniversalAmbientPip
     key={pipMode}
     initialMode={pipMode}
     lessonTitle={lessonTitle}
     vocabItems={vocabItems}
     sentenceDictationItems={sentenceDictationItems}
     initialSentenceSectionId={dictationSectionId}
     grammarItems={grammarItems}
     practiceItems={practiceItems}
     initialPracticeScope={practiceScope}
     onClose={() => setIsInAppFloatingOpen(false)}
     isFloatingInApp
    />
   ) : null}
  </>
 );
}
