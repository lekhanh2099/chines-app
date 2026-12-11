"use client";

import { ModuleSplitWorkspaceContent } from "@/features/hanzihome/components/layout/ModuleSplitWorkspaceContent";
import { HanziHomeFeatureProvider } from "@/features/hanzihome/context/HanziHomeFeatureProvider";
import type { LearningSyncUiState, StudyModule } from "@/features/hanzihome/context/types";
import type { HanziHomeLesson, UserLearningState } from "@/features/hanzihome/types";

type ModuleSplitWorkspaceProps = {
 readOnly: boolean;
 lesson: HanziHomeLesson;
 learningState: UserLearningState;
 learningSync?: LearningSyncUiState;
 activeModule: StudyModule;
 onSelectModule: (module: StudyModule) => void;
 onUpdateLearningSettings: (settings: Partial<UserLearningState["settings"]>) => void;
 onBookmarkVocab: (id: string) => void;
 onBookmarkGrammar: (id: string) => void;
};

export function ModuleSplitWorkspace(props: ModuleSplitWorkspaceProps) {
 return (
  <HanziHomeFeatureProvider {...props}>
   <div className="h-full min-h-0">
    <ModuleSplitWorkspaceContent />
   </div>
  </HanziHomeFeatureProvider>
 );
}
