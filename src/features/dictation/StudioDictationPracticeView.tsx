"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { DictationPracticeSurface } from "@/features/hanzihome/practice/lesson-dictation/DictationPracticeSurface";
import { practiceEntryFromTranscript } from "./dictation-workspace-utils";
import type { StudioDictationPracticeFlow } from "./useStudioDictationPracticeFlow";
import type { StudioDictationSourceState } from "./useStudioDictationSource";

/** Step 3: practice header and the shared dictation practice surface. */
export function StudioDictationPracticeView({
 source,
 flow,
 titleZh,
 titleVi,
 playbackModeLabel,
 onChangeMode,
 onChangeSource,
}: {
 source: StudioDictationSourceState;
 flow: StudioDictationPracticeFlow;
 titleZh: string;
 titleVi: string;
 playbackModeLabel: string;
 onChangeMode: () => void;
 onChangeSource: () => void;
}) {
 const t = useTranslations("Dictation");
 const { sourceEntries, selectedBook, selectedSection, selectedClip } = source;
 const { persistAttempt, attemptSaveError } = flow;
 return (
  <div className="grid gap-4">
   <section className="flex flex-col gap-3 border-b border-border-default pb-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="grid min-w-0 gap-1">
     <Typography variant="overline" tone="accent" weight="black">
      {t("stepPractice")}
     </Typography>
     <Typography as="h2" variant="sectionTitle" weight="black" clamp="one">
      {titleZh}
     </Typography>
     <Typography variant="bodySmall" tone="muted" clamp="one">
      {playbackModeLabel} · {titleVi}
     </Typography>
    </div>
    <div className="flex shrink-0 flex-wrap gap-2">
     <Button type="button" variant="outline" onClick={onChangeMode}>
      {t("changeMode")}
     </Button>
     <Button type="button" variant="outline" onClick={onChangeSource}>
      {t("changeSource")}
     </Button>
    </div>
   </section>

   <DictationPracticeSurface
    key={sourceEntries.map((entry) => entry.id).join("|")}
    entries={sourceEntries.map(practiceEntryFromTranscript)}
    referenceTitle={
     selectedBook?.title || selectedSection?.titleVi || selectedClip?.title || t("currentLesson")
    }
    onAttempt={persistAttempt}
   />
   {attemptSaveError ? (
    <Typography variant="caption" tone="danger">
     {t("saveError")}
    </Typography>
   ) : null}
  </div>
 );
}
