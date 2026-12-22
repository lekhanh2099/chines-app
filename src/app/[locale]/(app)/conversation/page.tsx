import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AppLoading } from "@/components/ui/feedback/app-loading";
import { AiConversationWorkspace } from "@/features/hanzihome/ai-conversation/AiConversationWorkspace";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
 params,
}: PageProps<"/[locale]/conversation">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("conversation") };
}

export default function ConversationPage() {
 return (
  <>
   <SkillsHubHeaderContext sectionId="conversation" />
   <div className="hanzihome-static-page h-full min-h-0 min-w-0">
    <Suspense fallback={<AppLoading variant="page" />}>
     <AiConversationWorkspace />
    </Suspense>
   </div>
  </>
 );
}
