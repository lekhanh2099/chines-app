"use client";

import { ChevronRight, Headphones } from "lucide-react";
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

    <div className="grid min-w-0 gap-3">
     {/* Side by side and one screen tall on wide screens, so both stay in view. */}
     <div className="grid min-w-0 gap-3 xl:h-[calc(100dvh-12rem)] xl:min-h-[34rem] xl:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
      <SkillsHubVideoSection />
      <SkillsHubReadingSection />
     </div>

     <Typography as="h2" variant="sectionTitle">
      {t("otherSkills")}
     </Typography>
     <div className="grid min-w-0 gap-3 lg:grid-cols-2">
      {otherSections.map((section) => {
       const SectionIcon = section.icon;
       return (
        <Card key={section.id} variant="interactive" padding="md" asChild>
         <Link href={section.href} prefetch={false} className="flex min-w-0 items-center gap-3">
          <IconTile tone={section.tone} size="md">
           <SectionIcon aria-hidden="true" />
          </IconTile>
          <div className="grid min-w-0 flex-1 gap-1">
           <Typography as="h3" variant="cardTitle">
            {tShell(`navigation.items.${section.id}`)}
           </Typography>
           <Typography as="p" variant="bodySmall" tone="secondary" clamp="two">
            {t(`sections.${section.id}.description`)}
           </Typography>
          </div>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-accent-text" />
         </Link>
        </Card>
       );
      })}
     </div>
    </div>
   </div>
  </PageContainer>
 );
}
