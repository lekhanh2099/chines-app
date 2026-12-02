"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
 ArrowUpDown,
 BookmarkCheck,
 ClipboardCheck,
 FileWarning,
 Languages,
 MapPin,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { PageContainer } from "@/components/layout/workspace/page-container";
import { Badge } from "@/components/ui/display/badge";
import { IconTile } from "@/components/ui/display/icon-tile";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { PageHeader } from "@/components/ui/layout/page-header";
import { Tabs, TabsContent } from "@/components/ui/navigation/tabs";
import { TranslationReviewPanel } from "./components/TranslationReviewPanel";
import type { ExamHubInitialPayload } from "./model/exam-hub-data";
import {
 loadErrorCorrectionDataset,
 loadGrammarDrillsDataset,
 loadWordOrderDataset,
} from "./model/exam-hub-lazy-datasets";
import {
 type ErrorCorrectionDataset,
 type ExamHubDataset,
 type ExamStudyMode,
 ExamStudyModeSchema,
 type ExamTabId,
 ExamTabIdSchema,
 type GrammarDrillsDataset,
 type WordOrderDataset,
} from "./model/exam-hub.schema";

const UnifiedVocabStudyHub = dynamic(
 () =>
  import("@/features/hanzihome/components/review/UnifiedVocabStudyHub").then(
   (module) => module.UnifiedVocabStudyHub,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

const ErrorCorrectionPanel = dynamic(
 () => import("./components/ErrorCorrectionPanel").then((module) => module.ErrorCorrectionPanel),
 { loading: () => <AppLoading variant="section" /> },
);

const WordOrderPanel = dynamic(
 () => import("./components/WordOrderPanel").then((module) => module.WordOrderPanel),
 { loading: () => <AppLoading variant="section" /> },
);

const GrammarDrillPanel = dynamic(
 () => import("./components/GrammarDrillPanel").then((module) => module.GrammarDrillPanel),
 { loading: () => <AppLoading variant="section" /> },
);

export function ExamHubPage({
 dataset,
 initialPayload,
}: {
 dataset?: ExamHubDataset;
 initialPayload?: ExamHubInitialPayload;
}) {
 const t = useTranslations("ExamHub");
 const [activeTab, setActiveTab] = useState<ExamTabId>(ExamTabIdSchema.enum.translation);
 const [studyMode, setStudyMode] = useState<ExamStudyMode>(ExamStudyModeSchema.enum.practice);
 const [showExplanations, setShowExplanations] = useState(true);
 const [errorCorrectionData, setErrorCorrectionData] = useState<ErrorCorrectionDataset | undefined>(
  dataset?.errorCorrection,
 );
 const [wordOrderData, setWordOrderData] = useState<WordOrderDataset | undefined>(
  dataset?.wordOrder,
 );
 const [grammarDrillsData, setGrammarDrillsData] = useState<GrammarDrillsDataset | undefined>(
  dataset?.grammarDrills,
 );

 useEffect(() => {
  let active = true;
  if (activeTab === ExamTabIdSchema.enum["error-correction"] && !errorCorrectionData) {
   void loadErrorCorrectionDataset().then((loaded) => {
    if (active) setErrorCorrectionData(loaded);
   });
  } else if (activeTab === ExamTabIdSchema.enum["word-order"] && !wordOrderData) {
   void loadWordOrderDataset().then((loaded) => {
    if (active) setWordOrderData(loaded);
   });
  } else if (activeTab === ExamTabIdSchema.enum["grammar-drills"] && !grammarDrillsData) {
   void loadGrammarDrillsDataset().then((loaded) => {
    if (active) setGrammarDrillsData(loaded);
   });
  }
  return () => {
   active = false;
  };
 }, [activeTab, errorCorrectionData, grammarDrillsData, wordOrderData]);

 const translationData = dataset?.translation ?? initialPayload?.translation;
 const translationTotal = translationData
  ? translationData.sentences.length + translationData.paragraphs.length
  : 0;
 const errorCorrectionTotal =
  errorCorrectionData?.items.length ?? initialPayload?.counts.errorCorrection ?? 0;
 const wordOrderTotal = wordOrderData?.items.length ?? initialPayload?.counts.wordOrder ?? 0;
 const grammarDrillsTotal = grammarDrillsData
  ? grammarDrillsData.positionChoices.length + grammarDrillsData.posChoices.length
  : (initialPayload?.counts.grammarDrills ?? 0);

 return (
  <PageContainer>
   <div className="grid min-w-0 gap-4">
    <div className="flex min-w-0 items-start gap-3">
     <IconTile tone="accent" size="sm">
      <ClipboardCheck aria-hidden="true" />
     </IconTile>
     <PageHeader
      density="compact"
      title={t("header.title")}
      description={t("header.description")}
      className="min-w-0 flex-1"
     />
    </div>

    <Tabs
     aria-label={t("tabs.ariaLabel")}
     value={activeTab}
     onValueChange={setActiveTab}
     underline
     className="grid min-w-0 gap-4"
     listClassName="sticky top-0 z-30 bg-background/95 backdrop-blur-md"
     items={[
      {
       key: ExamTabIdSchema.enum["marked-vocab"],
       label: t("tabs.markedVocab"),
       icon: BookmarkCheck,
      },
      {
       key: ExamTabIdSchema.enum.translation,
       label: t("tabs.translation"),
       icon: Languages,
       suffix: (
        <Badge variant="default" size="sm" casing="natural">
         {translationTotal}
        </Badge>
       ),
      },
      {
       key: ExamTabIdSchema.enum["error-correction"],
       label: t("tabs.errorCorrection"),
       icon: FileWarning,
       suffix: (
        <Badge variant="default" size="sm" casing="natural">
         {errorCorrectionTotal}
        </Badge>
       ),
      },
      {
       key: ExamTabIdSchema.enum["word-order"],
       label: t("tabs.wordOrder"),
       icon: ArrowUpDown,
       suffix: (
        <Badge variant="default" size="sm" casing="natural">
         {wordOrderTotal}
        </Badge>
       ),
      },
      {
       key: ExamTabIdSchema.enum["grammar-drills"],
       label: t("tabs.grammarDrills"),
       icon: MapPin,
       suffix: (
        <Badge variant="default" size="sm" casing="natural">
         {grammarDrillsTotal}
        </Badge>
       ),
      },
     ]}
    >
     <TabsContent value={ExamTabIdSchema.enum["marked-vocab"]}>
      {activeTab === ExamTabIdSchema.enum["marked-vocab"] ? (
       <UnifiedVocabStudyHub defaultSource="bookmarked-lessons" defaultOpenInline />
      ) : null}
     </TabsContent>

     <TabsContent value={ExamTabIdSchema.enum.translation}>
      {activeTab === ExamTabIdSchema.enum.translation && translationData ? (
       <TranslationReviewPanel
        data={translationData}
        mode={studyMode}
        onModeChange={setStudyMode}
        showExplanations={showExplanations}
        onShowExplanationsChange={setShowExplanations}
       />
      ) : null}
     </TabsContent>

     <TabsContent value={ExamTabIdSchema.enum["error-correction"]}>
      {activeTab === ExamTabIdSchema.enum["error-correction"] ? (
       errorCorrectionData ? (
        <ErrorCorrectionPanel
         data={errorCorrectionData}
         mode={studyMode}
         onModeChange={setStudyMode}
         showExplanations={showExplanations}
         onShowExplanationsChange={setShowExplanations}
        />
       ) : (
        <AppLoading variant="section" />
       )
      ) : null}
     </TabsContent>

     <TabsContent value={ExamTabIdSchema.enum["word-order"]}>
      {activeTab === ExamTabIdSchema.enum["word-order"] ? (
       wordOrderData ? (
        <WordOrderPanel
         data={wordOrderData}
         mode={studyMode}
         onModeChange={setStudyMode}
         showExplanations={showExplanations}
         onShowExplanationsChange={setShowExplanations}
        />
       ) : (
        <AppLoading variant="section" />
       )
      ) : null}
     </TabsContent>

     <TabsContent value={ExamTabIdSchema.enum["grammar-drills"]}>
      {activeTab === ExamTabIdSchema.enum["grammar-drills"] ? (
       grammarDrillsData ? (
        <GrammarDrillPanel
         data={grammarDrillsData}
         mode={studyMode}
         onModeChange={setStudyMode}
         showExplanations={showExplanations}
         onShowExplanationsChange={setShowExplanations}
        />
       ) : (
        <AppLoading variant="section" />
       )
      ) : null}
     </TabsContent>
    </Tabs>
   </div>
  </PageContainer>
 );
}
