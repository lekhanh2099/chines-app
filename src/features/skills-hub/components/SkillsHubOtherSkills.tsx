"use client";

import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { Link } from "@/i18n/navigation";

import { skillsHubSectionIdSchema, skillsHubSections } from "../skills-hub-sections";

// Shadowing and daily reading have their own panels on the hub.
const otherSections = skillsHubSections.filter(
 (section) =>
  section.id !== skillsHubSectionIdSchema.enum.shadowing &&
  section.id !== skillsHubSectionIdSchema.enum.dailyReading,
);

/** The remaining skills as compact rows, so they fit beside the two main panels. */
export function SkillsHubOtherSkills() {
 const t = useTranslations("SkillsHub");
 const tShell = useTranslations("Shell");

 return (
  <Card variant="section" padding="lg" asChild>
   <section aria-labelledby="skills-hub-other-skills" className="grid min-w-0 gap-2">
    <Typography as="h2" variant="sectionTitle" id="skills-hub-other-skills">
     {t("otherSkills")}
    </Typography>
    <ul className="grid min-w-0">
     {otherSections.map((section) => {
      const SectionIcon = section.icon;
      return (
       <li key={section.id} className="min-w-0">
        <Button variant="navigation" align="start" wrap="normal" asChild>
         <Link
          href={section.href}
          prefetch={false}
          className="flex w-full min-w-0 items-center gap-3"
         >
          <IconTile tone={section.tone} size="sm">
           <SectionIcon aria-hidden="true" />
          </IconTile>
          <span className="grid min-w-0 flex-1">
           <Typography as="span" variant="label">
            {tShell(`navigation.items.${section.id}`)}
           </Typography>
           <Typography as="span" variant="caption" tone="muted" clamp="one">
            {t(`sections.${section.id}.description`)}
           </Typography>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-accent-text" />
         </Link>
        </Button>
       </li>
      );
     })}
    </ul>
   </section>
  </Card>
 );
}
