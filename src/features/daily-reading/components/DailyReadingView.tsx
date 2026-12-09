"use client";

import { ArrowLeft } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/actions/button";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Card } from "@/components/ui/layout/card";
import { Tabs, TabsContent } from "@/components/ui/navigation/tabs";
import { Typography } from "@/components/ui/display/typography";
import { DEFAULT_LESSON_DISPLAY_MODE } from "@/features/hanzihome/components/lesson-overview/types";
import { LessonReviewHub } from "@/features/hanzihome/components/review/LessonReviewHub";
import { dictationSourcesToPipItems } from "@/features/hanzihome/components/review/vocab-hub-custom";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { ReaderNotes } from "@/features/reading/components/ReaderStudyModules";
import { businessChinesePronunciationAnalyses } from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import type { ReaderDocumentResource } from "@/features/reading/model/reading-document.schemas";
import { DailyReadingNoteCard } from "@/features/daily-reading/components/DailyReadingNoteCard";
import { useMandarinReaderSpeechService } from "@/features/speech/MandarinTtsProvider";
import { useVocabInspector } from "@/features/dictionary/hooks/useVocabInspector";
import { useReaderSessionPronunciation } from "@/features/reading/hooks/useReaderSessionPronunciation";
import { DailyReadingLearningSupportPanel } from "@/features/daily-reading/components/DailyReadingLearningSupportPanel";
import { DailyReadingReaderTab } from "@/features/daily-reading/components/DailyReadingReaderTab";
import { DailyReadingQuestions } from "@/features/daily-reading/components/DailyReadingQuestions";
import {
 DailyReadingMasthead,
 DailyReadingViewHeader,
} from "@/features/daily-reading/components/DailyReadingViewHeader";
import {
 buildDailyReadingPipVocabItems,
 DailyReadingVocabPip,
} from "@/features/daily-reading/components/DailyReadingVocabPip";
import { DailyReadingVocabularyTab } from "@/features/daily-reading/components/DailyReadingVocabularyTab";
import {
 DailyReadingGrammarList,
 DailyReadingSourcePanel,
 DailyReadingTranslationProgressNotice,
} from "@/features/daily-reading/components/DailyReadingDetailPanels";
import {
 analyzeDailyReadingText,
 availableTabs,
 dailyReadingDictationSources,
 dailyReadingTranslationSegments,
 type DailyReadingTab,
 emptyReaderDocument,
 fallbackTabs,
 filterDailyReadingVocabItems,
 findDailyReading,
 tabLabelKey,
} from "@/features/daily-reading/components/daily-reading-library-utils";
import { useDailyReadingAnnotations } from "@/features/daily-reading/hooks/useDailyReadingAnnotations";
import { useDailyReadingHeaderBreadcrumb } from "@/features/daily-reading/hooks/useDailyReadingHeaderBreadcrumb";
import { useDailyReadingPip } from "@/features/daily-reading/hooks/useDailyReadingPip";
import { useDailyReadingTranslationProgress } from "@/features/daily-reading/hooks/useDailyReadingTranslationProgress";
import { useDailyReadingLibrary } from "@/features/daily-reading/services/daily-reading.client";
import { buildDailyReadingReaderDocument } from "@/features/daily-reading/model/daily-reading-view-model";
import { ReaderPronunciationSessionProvider } from "@/features/hanzihome/reader-adapters/reader-pronunciation-session";
import { BusinessChineseWorkspaceNavMenu } from "@/features/hanzihome/components/business-chinese/BusinessChineseWorkspaceNavMenu";
import { useReadingFocusWorkspace } from "@/features/hanzihome/components/business-chinese/useReadingFocusWorkspace";
import {
 splitWorkspaceTabs,
 useWorkspaceTabCapacity,
} from "@/features/hanzihome/components/business-chinese/useWorkspaceTabOverflow";

const LessonDictationWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/practice/LessonDictationWorkspace").then(
   (module) => module.LessonDictationWorkspace,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

const LessonTranslationWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/practice/LessonTranslationWorkspace").then(
   (module) => module.LessonTranslationWorkspace,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

export function DailyReadingView({ id, onBack }: { id: string; onBack(): void }) {
 const t = useTranslations("DailyReading");
 const locale = useLocale();
 const library = useDailyReadingLibrary();
 const learningState = useLearningState();
 const speech = useMandarinReaderSpeechService();
 const { openInspector } = useVocabInspector();
 const displayMode =
  learningState.state.settings.lessonTextDisplayMode ?? DEFAULT_LESSON_DISPLAY_MODE;
 const reading = findDailyReading(library.items, id);
 const [tab, setTab] = useState<DailyReadingTab>("reader");
 const tabs = reading === null ? fallbackTabs : availableTabs(reading);
 const tabItems = tabs.map((key) => ({ key, label: t(tabLabelKey(key)) }));
 const tabCapacity = useWorkspaceTabCapacity();
 const translation =
  reading?.enrichment.translation.status === "ready" ? reading.enrichment.translation.data : null;
 const translationRun = library.enrichmentRuns.find(
  (run) =>
   reading !== null &&
   run.articleId === reading.id &&
   run.articleFingerprint === reading.article.fingerprint &&
   run.module === "translation",
 );
 const translationProgressEvents = useDailyReadingTranslationProgress({
  translationRunId: translationRun?.runId ?? "",
  translationWorkflowRunId:
   translationRun?.status === "pending" || translationRun?.status === "failed"
    ? translationRun.workflowRunId
    : "",
  streamArticleId: reading?.id ?? "",
  streamArticleFingerprint: reading?.article.fingerprint ?? "",
 });
 const transientTranslationParagraphs = translationProgressEvents.flatMap(
  (event) => event.paragraphs,
 );
 const latestTranslationProgress = translationProgressEvents.at(-1);
 const readerDocument =
  reading === null
   ? null
   : buildDailyReadingReaderDocument(reading, transientTranslationParagraphs);
 const titlePronunciation =
  reading === null ? null : analyzeDailyReadingText(reading.article.titleZh);
 const pronunciation = useReaderSessionPronunciation(readerDocument?.segments ?? [], true);
 const dateFormatter = useMemo(
  () =>
   new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
   }),
  [locale],
 );
 const shortDateFormatter = useMemo(
  () =>
   new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
   }),
  [locale],
 );

 const readerVocabulary: ReaderDocumentResource["vocabulary"] =
  reading && reading.enrichment.vocabulary.status === "ready"
   ? reading.enrichment.vocabulary.data.items.map((item) => ({
      id: item.id,
      word: item.hanzi,
      pinyin: "",
      meaning: item.meaningVi,
     }))
   : [];

 const analysisBySegmentId = readerDocument
  ? businessChinesePronunciationAnalyses(readerDocument)
  : new Map();

 const { annotationsQuery, selection } = useDailyReadingAnnotations({
  reading,
  selectionOptions: {
   document: readerDocument ?? emptyReaderDocument,
   vocabulary: readerVocabulary,
   stateOwner: "daily",
   analysisBySegmentId,
   selectSegment: () => {},
   stop: () => speech.stop(),
  },
 });

 const [vocabSearchQuery, setVocabSearchQuery] = useState("");
 const pip = useDailyReadingPip();

 const rawVocabItems =
  reading?.enrichment.vocabulary.status === "ready"
   ? reading.enrichment.vocabulary.data.items
   : null;
 const vocabItems = rawVocabItems ?? [];
 const filteredVocabItems = filterDailyReadingVocabItems(vocabItems, vocabSearchQuery);
 const isPipActive = pip.isPipOpen || pip.isInAppFloatingOpen;
 const isReviewTabActive = tab === "review";
 const reviewVocabItems =
  reading && isReviewTabActive ? buildDailyReadingPipVocabItems(reading, vocabItems) : [];
 const reviewTranslationSegments =
  reading && isReviewTabActive ? dailyReadingTranslationSegments(reading) : [];
 const reviewDictationSources =
  reading && (isReviewTabActive || isPipActive) ? dailyReadingDictationSources(reading) : [];
 const reviewSentenceDictationItems = dictationSourcesToPipItems(reviewDictationSources);
 const reviewDictationCount = reviewDictationSources.reduce(
  (sum, source) => sum + source.entries.length,
  0,
 );

 useDailyReadingHeaderBreadcrumb(reading);
 useReadingFocusWorkspace();

 if (reading === null || readerDocument === null) {
  return (
   <Card variant="subtle" padding="lg" className="grid gap-3">
    <Typography tone="danger">{t("generated.notFound")}</Typography>
    <Button
     type="button"
     variant="outline"
     size="toolbar"
     className="justify-self-start"
     onClick={onBack}
    >
     <ArrowLeft data-icon="inline-start" />
     {t("document.back")}
    </Button>
   </Card>
  );
 }

 const effectiveTab = tabs.includes(tab) ? tab : "reader";
 const { visibleTabs, overflowTabs } = splitWorkspaceTabs(tabItems, effectiveTab, tabCapacity);
 return (
  <div className="grid min-w-0 gap-3">
   {effectiveTab === "reader" ? (
    <div className="flex items-center md:hidden">
     <Button type="button" variant="ghost" size="toolbar" onClick={onBack}>
      <ArrowLeft />
      {t("document.back")}
     </Button>
    </div>
   ) : (
    <DailyReadingViewHeader
     reading={reading}
     displayMode={displayMode}
     titlePronunciation={titlePronunciation}
     shortDateFormatter={shortDateFormatter}
     onBack={onBack}
    />
   )}

   <ReaderPronunciationSessionProvider>
    <DailyReadingReaderTab
     readerDocument={readerDocument}
     vocabulary={readerVocabulary}
     pronunciation={pronunciation}
     displayMode={displayMode}
     onDisplayModeChange={(value) =>
      learningState.updateSettings({ lessonTextDisplayMode: { ...displayMode, ...value } })
     }
     display={{
      value: displayMode,
      onChange: (value) =>
       learningState.updateSettings({ lessonTextDisplayMode: { ...displayMode, ...value } }),
     }}
     speech={speech}
     annotations={annotationsQuery.data}
     selection={selection}
     openInspector={openInspector}
     readerTabActive={effectiveTab === "reader"}
     renderLayout={({ content, toolbar }) => (
      <Tabs
       value={effectiveTab}
       items={visibleTabs}
       onValueChange={setTab}
       overflow={
        <BusinessChineseWorkspaceNavMenu
         tabs={overflowTabs}
         activeView={effectiveTab}
         onActiveViewChange={(view) => {
          const next = tabs.find((key) => key === view);
          if (next) setTab(next);
         }}
        />
       }
       actions={toolbar}
       listClassName="sticky top-0 z-30 bg-background/95 backdrop-blur-sm"
       aria-label={t("tabs.aria")}
      >
       <TabsContent value="reader" className="grid gap-3 pt-3">
        <DailyReadingMasthead
         reading={reading}
         displayMode={displayMode}
         titlePronunciation={titlePronunciation}
         shortDateFormatter={shortDateFormatter}
        />
        {latestTranslationProgress !== undefined && translation === null ? (
         <DailyReadingTranslationProgressNotice
          failed={translationRun?.status === "failed"}
          progress={latestTranslationProgress}
         />
        ) : null}
        {content}
       </TabsContent>

       <TabsContent value="notes" className="grid gap-4 pt-3">
        {annotationsQuery.data && annotationsQuery.data.length > 0 ? (
         <ReaderNotes annotations={annotationsQuery.data} onRemove={selection.removeAnnotation} />
        ) : null}
        <DailyReadingNoteCard reading={reading} />
       </TabsContent>

       <TabsContent value="support" className="pt-3">
        <DailyReadingLearningSupportPanel reading={reading} />
       </TabsContent>

       <TabsContent value="questions" className="pt-3">
        <DailyReadingQuestions reading={reading} />
       </TabsContent>

       <TabsContent value="vocabulary" className="pt-3">
        {reading.enrichment.vocabulary.status === "ready" ? (
         <DailyReadingVocabularyTab
          vocabItems={vocabItems}
          filteredVocabItems={filteredVocabItems}
          vocabSearchQuery={vocabSearchQuery}
          onVocabSearchQueryChange={setVocabSearchQuery}
          displayMode={displayMode}
          isPipActive={isPipActive}
          pipMode={pip.pipMode}
          onTogglePip={(mode) => void pip.handleTogglePip(mode)}
         />
        ) : null}
       </TabsContent>

       <TabsContent value="review" className="pt-3">
        <LessonReviewHub
         lessonTitle={reading.article.titleZh}
         vocabItems={reviewVocabItems}
         sentenceDictationItems={reviewSentenceDictationItems}
         translationCount={reviewTranslationSegments.length}
         dictationCount={reviewDictationCount}
         translationContent={
          reviewTranslationSegments.length > 0 ? (
           <LessonTranslationWorkspace
            segments={reviewTranslationSegments}
            displayMode={displayMode}
           />
          ) : undefined
         }
         dictationContent={
          reviewDictationSources.length > 0 ? (
           <LessonDictationWorkspace
            sources={reviewDictationSources}
            titleVi={translation?.titleVi || reading.article.titleZh}
            titleZh={reading.article.titleZh}
            onOpenPip={() =>
             void pip.handleTogglePip(
              reviewSentenceDictationItems.length > 0 ? "sentence-dictation" : "dictation",
             )
            }
            isPipActive={
             isPipActive && (pip.pipMode === "sentence-dictation" || pip.pipMode === "dictation")
            }
           />
          ) : undefined
         }
         pip={{
          isOpen: isPipActive,
          onToggle: (mode) => void pip.handleTogglePip(mode),
          onClose: () => {
           if (pip.isPipOpen) pip.closePip();
           if (pip.isInAppFloatingOpen) pip.setIsInAppFloatingOpen(false);
          },
         }}
        />
       </TabsContent>

       <TabsContent value="grammar" className="pt-3">
        <DailyReadingGrammarList reading={reading} />
       </TabsContent>

       <TabsContent value="source" className="pt-3">
        <DailyReadingSourcePanel reading={reading} dateFormatter={dateFormatter} />
       </TabsContent>
      </Tabs>
     )}
    />
   </ReaderPronunciationSessionProvider>
   <DailyReadingVocabPip
    reading={reading}
    vocabItems={vocabItems}
    sentenceDictationItems={reviewSentenceDictationItems}
    pip={pip}
   />
  </div>
 );
}
