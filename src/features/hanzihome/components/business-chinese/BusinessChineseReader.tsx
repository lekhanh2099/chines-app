"use client";

import { useMemo } from "react";
import { useLessonReader } from "@/features/hanzihome/reader-adapters/useLessonReader";
import { LessonReaderHeaderSettings } from "@/features/hanzihome/reader-adapters/LessonReaderTools";
import { Reader } from "@/features/reader/components/Reader";
import type { ReaderDocumentModel } from "@/features/reader/model/reader-document.types";
import type { ReaderServices } from "@/features/reader/runtime/reader-services";

export function BusinessChineseReader({
 document,
 bookKey,
 services,
 stickyToolbar = true,
 disableSpeech = false,
}: {
 document: ReaderDocumentModel;
 bookKey: string;
 services?: ReaderServices;
 /** Off under a sticky audio player, so the two bars never stack over the text. */
 stickyToolbar?: boolean;
 /** Disables TTS playback and read-aloud toolbar when the section has its own audio recording. */
 disableSpeech?: boolean;
}) {
 const integration = useLessonReader({
  document,
  bookKey,
 });

 const mergedServices = useMemo<ReaderServices>(
  () => ({
   ...integration.services,
   ...services,
   ...(disableSpeech ? { speech: undefined } : {}),
   compactContent: true,
   toolbar: {
    stickyOffset: "page",
    hidePinyinToggle: true,
    hideTranslationToggle: true,
    hideAdvancedTools: true,
    ...integration.services.toolbar,
    ...services?.toolbar,
    ...(stickyToolbar ? {} : { stickyOffset: "none" }),
    ...(disableSpeech
     ? {
        hideSegmentNavigation: true,
        hideToolbar: !services?.toolbar?.leadingActions && !services?.toolbar?.actions,
       }
     : {}),
   },
   renderReader: ({ content, toolbar }) => {
    const workspace = services?.renderReader ? (
     <>
      <LessonReaderHeaderSettings
       displayMode={integration.displayMode}
       onDisplayModeChange={integration.updateDisplay}
      />
      {services.renderReader({ content, toolbar })}
     </>
    ) : (
     content
    );
    return integration.services.renderReader
     ? integration.services.renderReader({ content: workspace, toolbar: null })
     : workspace;
   },
  }),
  [
   integration.services,
   integration.displayMode,
   integration.updateDisplay,
   services,
   stickyToolbar,
   disableSpeech,
  ],
 );

 return <Reader data={integration.data} display={integration.display} services={mergedServices} />;
}
