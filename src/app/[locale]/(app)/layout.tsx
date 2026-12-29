import { RouteLoadingBoundary } from "@/components/layout/loading/RouteLoadingBoundary";
import { AppScrollViewport } from "@/components/layout/scroll/AppScrollViewport";
import { Header } from "@/components/layout/header/Header";
import { MobileBottomNavigation } from "@/components/layout/navigation/Sidebar";
import { UnsavedDraftNavigationGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { AppShellFrame } from "@/components/layout/shell/AppShellFrame";
import { AppNotificationToasts } from "@/components/layout/runtime/AppNotificationToasts";
import { DailyReadingNotificationAgent } from "@/features/daily-reading/runtime/DailyReadingNotificationAgent";
import {
 GlobalHeaderStudyDialogs,
 GlobalHeaderStudySettingsItems,
} from "@/features/hanzihome/components/layout/GlobalHeaderControls";
import { HanziHomeSidebar } from "@/features/hanzihome/components/layout/ContentCapabilityViews";
import { HanziHomeGlobalSearchBridge } from "@/features/hanzihome/search/HanziHomeGlobalSearchBridge";
import { HanziTypographyPreferenceBridge } from "@/features/hanzihome/typography/HanziTypographyPreferenceBridge";
import { DialogueVoicePreferenceBridge } from "@/features/hanzihome/speech/DialogueVoicePreferenceBridge";
import { LearnedReadingsProvider } from "@/features/hanzihome/pronunciation/LearnedReadingsProvider";
import { LearningStateSyncAgent } from "@/features/hanzihome/hooks/useLearningState";
import {
 ListeningPhoneSlot,
 ListeningSidebarSlot,
} from "@/features/passive-listening/components/ListeningNowPlaying";
import { ListeningPlayerAgent } from "@/features/passive-listening/runtime/ListeningPlayerAgent";
import { LearningProgressSyncAgent } from "@/features/personal-learning/sync/LearningProgressSyncAgent";
import { SkillVisitAgent } from "@/features/skills-hub/runtime/SkillVisitAgent";
import { ShadowingScriptAgent } from "@/features/youtube-shadowing/runtime/ShadowingScriptAgent";
import { Suspense } from "react";

/**
 * The proxy admits the learner before any page is served. This layout stays free of request data so
 * that pages which do not need any are prerendered; account state loads in the browser.
 */
export default function AppLayout({
 children,
}: Readonly<{
 children: React.ReactNode;
}>) {
 return (
  <UnsavedDraftNavigationGuard>
   <LearningStateSyncAgent />
   <HanziTypographyPreferenceBridge />
   <DialogueVoicePreferenceBridge />
   <DailyReadingNotificationAgent />
   <ShadowingScriptAgent />
   <LearningProgressSyncAgent />
   <ListeningPlayerAgent />
   <Suspense fallback={null}>
    <SkillVisitAgent />
   </Suspense>
   <AppNotificationToasts />
   <LearnedReadingsProvider>
    <AppShellFrame sidebar={<HanziHomeSidebar nowPlaying={<ListeningSidebarSlot />} />}>
     <Header
      actions={<GlobalHeaderStudyDialogs />}
      quickSettingsExtras={<GlobalHeaderStudySettingsItems />}
      quickListeningExtras={<GlobalHeaderStudySettingsItems listening />}
     />
     <Suspense fallback={null}>
      <HanziHomeGlobalSearchBridge />
     </Suspense>
     {/* Ahead of the page in the HTML, because the browser draws a long page while still reading it.
        On screen, for the keyboard and for screen readers it stands behind the page. */}
     <ListeningPhoneSlot />
     <MobileBottomNavigation />
     <AppScrollViewport className="page-shell nova-page scrollbar-soft">
      <RouteLoadingBoundary>{children}</RouteLoadingBoundary>
     </AppScrollViewport>
    </AppShellFrame>
   </LearnedReadingsProvider>
  </UnsavedDraftNavigationGuard>
 );
}
