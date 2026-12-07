import { AppScrollViewport } from "@/components/layout/scroll/AppScrollViewport";
import { Header } from "@/components/layout/header/Header";
import { MobileBottomNavigation, Sidebar } from "@/components/layout/navigation/Sidebar";
import { UnsavedDraftNavigationGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { AppShellFrame } from "@/components/layout/shell/AppShellFrame";
import { AppNotificationToasts } from "@/components/layout/runtime/AppNotificationToasts";
import { DailyReadingNotificationAgent } from "@/features/daily-reading/runtime/DailyReadingNotificationAgent";
import { DailyReadingSchedulerAgent } from "@/features/daily-reading/runtime/DailyReadingSchedulerAgent";
import {
 GlobalHeaderStudyDialogs,
 GlobalHeaderStudySettingsItems,
} from "@/features/hanzihome/components/layout/GlobalHeaderControls";
import { HanziHomeGlobalSearchBridge } from "@/features/hanzihome/search/HanziHomeGlobalSearchBridge";
import { HanziTypographyPreferenceBridge } from "@/features/hanzihome/typography/HanziTypographyPreferenceBridge";
import { DialogueVoicePreferenceBridge } from "@/features/hanzihome/speech/DialogueVoicePreferenceBridge";
import { LearningStateSyncAgent } from "@/features/hanzihome/hooks/useLearningState";
import { hasHanziHomeContentCapability } from "@/features/hanzihome/server/content-capability";
import { ShadowingScriptAgent } from "@/features/youtube-shadowing/runtime/ShadowingScriptAgent";
import { requireAuthenticatedRoute } from "@/lib/api/authenticated-route";
import { connection } from "next/server";

export default async function AppLayout({
 children,
}: Readonly<{
 children: React.ReactNode;
}>) {
 await connection();
 const auth = await requireAuthenticatedRoute();
 const canManageContent =
  auth.authenticated &&
  (await hasHanziHomeContentCapability(auth.context.supabase, auth.context.user.id));

 return (
  <UnsavedDraftNavigationGuard>
   <LearningStateSyncAgent />
   <HanziTypographyPreferenceBridge />
   <DialogueVoicePreferenceBridge />
   <DailyReadingSchedulerAgent />
   <DailyReadingNotificationAgent />
   <ShadowingScriptAgent />
   <AppNotificationToasts />
   <AppShellFrame sidebar={<Sidebar canManageContent={canManageContent} />}>
    <Header
     actions={<GlobalHeaderStudyDialogs />}
     quickSettingsExtras={<GlobalHeaderStudySettingsItems />}
     quickListeningExtras={<GlobalHeaderStudySettingsItems listening />}
    />
    <HanziHomeGlobalSearchBridge />
    <AppScrollViewport className="page-shell nova-page scrollbar-soft">
     {children}
    </AppScrollViewport>
    <MobileBottomNavigation canManageContent={canManageContent} />
   </AppShellFrame>
  </UnsavedDraftNavigationGuard>
 );
}
