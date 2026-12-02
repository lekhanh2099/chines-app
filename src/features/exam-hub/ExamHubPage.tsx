"use client";

import { useState } from "react";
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
import { PageHeader } from "@/components/ui/layout/page-header";
import { Tabs, TabsContent } from "@/components/ui/navigation/tabs";
import { UnifiedVocabStudyHub } from "@/features/hanzihome/components/review/UnifiedVocabStudyHub";
import { ErrorCorrectionPanel } from "./components/ErrorCorrectionPanel";
import { GrammarDrillPanel } from "./components/GrammarDrillPanel";
import { TranslationReviewPanel } from "./components/TranslationReviewPanel";
import { WordOrderPanel } from "./components/WordOrderPanel";
import {
 type ExamHubDataset,
 type ExamStudyMode,
 ExamStudyModeSchema,
 type ExamTabId,
 ExamTabIdSchema,
} from "./model/exam-hub.schema";

export function ExamHubPage({ dataset }: { dataset: ExamHubDataset }) {
 const t = useTranslations("ExamHub");
 const [activeTab, setActiveTab] = useState<ExamTabId>(ExamTabIdSchema.enum.translation);
 const [studyMode, setStudyMode] = useState<ExamStudyMode>(ExamStudyModeSchema.enum.practice);
 const [showExplanations, setShowExplanations] = useState(true);

 const translationTotal =
  dataset.translation.sentences.length + dataset.translation.paragraphs.length;
 const errorCorrectionTotal = dataset.errorCorrection.items.length;
 const wordOrderTotal = dataset.wordOrder.items.length;
 const grammarDrillsTotal =
  dataset.grammarDrills.positionChoices.length + dataset.grammarDrills.posChoices.length;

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
      <UnifiedVocabStudyHub defaultSource="bookmarked-lessons" defaultOpenInline />
     </TabsContent>

     <TabsContent value={ExamTabIdSchema.enum.translation}>
      <TranslationReviewPanel
       data={dataset.translation}
       mode={studyMode}
       onModeChange={setStudyMode}
       showExplanations={showExplanations}
       onShowExplanationsChange={setShowExplanations}
      />
     </TabsContent>

     <TabsContent value={ExamTabIdSchema.enum["error-correction"]}>
      <ErrorCorrectionPanel
       data={dataset.errorCorrection}
       mode={studyMode}
       onModeChange={setStudyMode}
       showExplanations={showExplanations}
       onShowExplanationsChange={setShowExplanations}
      />
     </TabsContent>

     <TabsContent value={ExamTabIdSchema.enum["word-order"]}>
      <WordOrderPanel
       data={dataset.wordOrder}
       mode={studyMode}
       onModeChange={setStudyMode}
       showExplanations={showExplanations}
       onShowExplanationsChange={setShowExplanations}
      />
     </TabsContent>

     <TabsContent value={ExamTabIdSchema.enum["grammar-drills"]}>
      <GrammarDrillPanel
       data={dataset.grammarDrills}
       mode={studyMode}
       onModeChange={setStudyMode}
       showExplanations={showExplanations}
       onShowExplanationsChange={setShowExplanations}
      />
     </TabsContent>
    </Tabs>
   </div>
  </PageContainer>
 );
}
