"use client";

import { Headphones } from "lucide-react";
import { useTranslations } from "next-intl";

import { PageContainer } from "@/components/layout/workspace/page-container";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { PageHeader } from "@/components/ui/layout/page-header";
import { Link } from "@/i18n/navigation";

import { SkillsHubReadingSection } from "./components/SkillsHubReadingSection";
import { SkillsHubVideoSection } from "./components/SkillsHubVideoSection";
import { SkillsHubWeekStrip } from "./components/SkillsHubWeekStrip";
import { skillsHubSectionIdSchema, skillsHubSections } from "./skills-hub-sections";

export function SkillsHubPage() {
 const t = useTranslations("SkillsHub");
 const tShell = useTranslations("Shell");

 // Shadowing and daily reading have their own panels above.
 const otherSections = skillsHubSections.filter(
  (section) =>
   section.id !== skillsHubSectionIdSchema.enum.shadowing &&
   section.id !== skillsHubSectionIdSchema.enum.dailyReading,
 );

 return (
  <PageContainer>
   <div className="grid min-w-0 gap-4">
    <div className="flex min-w-0 flex-wrap items-start gap-3 border-b border-border-default pb-4">
     <IconTile tone="accent" size="md">
      <Headphones aria-hidden="true" />
     </IconTile>
     <PageHeader
      title={t("header.title")}
      description={t("header.description")}
      className="min-w-0 flex-1"
     />
     <SkillsHubWeekStrip />
    </div>

    {/* From a mid-width window up, reading stays pinned beside the video list however long it grows. */}
    <div className="@container min-w-0">
     <div className="grid min-w-0 gap-3 @2xl:grid-cols-[minmax(0,1fr)_20rem] @2xl:items-start @5xl:grid-cols-[minmax(0,1fr)_22rem]">
      <SkillsHubVideoSection />
      <div className="grid min-w-0 gap-3 @2xl:sticky @2xl:top-3">
       <SkillsHubReadingSection />
       <nav aria-label={t("otherSkills")} className="grid min-w-0 gap-2">
        <Typography as="h2" variant="overline" tone="muted">
         {t("otherSkills")}
        </Typography>
        <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
         {otherSections.map((section) => {
          const SectionIcon = section.icon;
          return (
           <li key={section.id} className="min-w-0">
            <Card variant="interactive" padding="sm" asChild>
             <Link
              href={section.href}
              prefetch={false}
              title={t(`sections.${section.id}.description`)}
              className="flex min-w-0 items-center gap-2"
             >
              <IconTile tone={section.tone} size="sm">
               <SectionIcon aria-hidden="true" />
              </IconTile>
              <span className="min-w-0 flex-1 truncate">
               <Typography as="span" variant="label">
                {tShell(`navigation.items.${section.id}`)}
               </Typography>
              </span>
             </Link>
            </Card>
           </li>
          );
         })}
        </ul>
       </nav>
      </div>
     </div>
    </div>
   </div>
  </PageContainer>
 );
}
