"use client";

import { Headphones } from "lucide-react";
import { useTranslations } from "next-intl";

import { PageContainer } from "@/components/layout/workspace/page-container";
import { IconTile } from "@/components/ui/display/icon-tile";
import { PageHeader } from "@/components/ui/layout/page-header";

import { SkillsHubOtherSkills } from "./components/SkillsHubOtherSkills";
import { SkillsHubReadingSection } from "./components/SkillsHubReadingSection";
import { SkillsHubVideoSection } from "./components/SkillsHubVideoSection";
import { SkillsHubWeekStrip } from "./components/SkillsHubWeekStrip";

/**
 * On wide screens the hub fills the shell: shadowing takes the main column and
 * daily reading plus the other skills sit in a rail beside it, so everything is
 * in view at once and only the video list scrolls. Narrower screens stack them.
 */
export function SkillsHubPage() {
 const t = useTranslations("SkillsHub");

 return (
  <PageContainer className="xl:h-full" contentClassName="xl:h-full">
   <div className="grid min-w-0 gap-4 xl:h-full xl:min-h-0 xl:grid-rows-[auto_minmax(0,1fr)]">
    <div className="flex min-w-0 flex-wrap items-start gap-3 border-b border-border-default pb-4">
     <IconTile tone="accent" size="md">
      <Headphones aria-hidden="true" />
     </IconTile>
     <PageHeader
      title={t("header.title")}
      description={t("header.description")}
      className="min-w-0 flex-1 basis-56"
     />
     <SkillsHubWeekStrip />
    </div>

    <div className="grid min-w-0 gap-3 xl:min-h-0 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
     <SkillsHubVideoSection />
     <div className="grid min-w-0 content-start gap-3 xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain scrollbar-soft">
      <SkillsHubReadingSection />
      <SkillsHubOtherSkills />
     </div>
    </div>
   </div>
  </PageContainer>
 );
}
