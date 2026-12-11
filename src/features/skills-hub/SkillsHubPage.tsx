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
import { getVisibleSkillsHubSections, skillsHubSectionIdSchema } from "./skills-hub-sections";

export function SkillsHubPage({ canManageContent }: { canManageContent: boolean }) {
 const t = useTranslations("SkillsHub");
 const tShell = useTranslations("Shell");

 // Shadowing and daily reading have their own panels above.
 const otherSections = getVisibleSkillsHubSections(canManageContent).filter(
  (section) =>
   section.id !== skillsHubSectionIdSchema.enum.shadowing &&
   section.id !== skillsHubSectionIdSchema.enum.dailyReading,
 );

 return (
  <PageContainer>
   <div className="grid min-w-0 gap-3">
    <div className="flex min-w-0 flex-wrap items-center gap-3">
     <IconTile tone="accent" size="sm">
      <Headphones aria-hidden="true" />
     </IconTile>
     <PageHeader title={t("header.title")} density="compact" className="min-w-0 flex-[1_1_10rem]" />
     <SkillsHubWeekStrip />
    </div>

    <SkillsHubVideoSection />
    <SkillsHubReadingSection />

    <nav aria-label={t("otherSkills")} className="@container min-w-0">
     <ul className="grid min-w-0 grid-cols-2 gap-2 @3xl:grid-cols-4">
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
  </PageContainer>
 );
}
