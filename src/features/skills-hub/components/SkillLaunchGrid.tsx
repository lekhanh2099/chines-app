"use client";

import { useTranslations } from "next-intl";

import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { useHanziHomeCanEdit } from "@/features/hanzihome/hooks/useHanziHomeCanEdit";
import { Link } from "@/i18n/navigation";

import { useSkillLabels } from "../hooks/useSkillLabels";
import { getVisibleSkillsHubSections, skillGroupIdSchema } from "../skills-hub-sections";

/** The skills an account may open, group by group. Their places never change with use. */
export function useSkillGroups() {
 const sections = getVisibleSkillsHubSections(useHanziHomeCanEdit());
 return skillGroupIdSchema.options.map((id) => ({
  id,
  sections: sections.filter((section) => section.group === id),
 }));
}

/** Every skill as a small tile, one tap away. */
export function SkillLaunchGrid() {
 const t = useTranslations("SkillsHub");
 const { skillName } = useSkillLabels();
 const sections = useSkillGroups().flatMap((group) => group.sections);

 return (
  <nav aria-label={t("groups.title")} className="@container min-w-0">
   <ul className="grid min-w-0 auto-rows-fr grid-cols-3 gap-2 @3xl:grid-cols-5 @7xl:grid-cols-9">
    {sections.map(({ id, href, tone, icon: SectionIcon }) => (
     <li key={id} className="min-w-0">
      <Card variant="interactive" padding="sm" asChild>
       <Link
        href={href}
        prefetch={false}
        title={t(`sections.${id}.description`)}
        className="flex h-full min-w-0 flex-col items-center justify-center gap-1.5 text-center @3xl:flex-row @3xl:justify-start @3xl:gap-2 @3xl:text-left"
       >
        <IconTile tone={tone} size="sm">
         <SectionIcon aria-hidden="true" />
        </IconTile>
        <Typography
         as="span"
         variant="caption"
         wrapping="breakWords"
         className="min-w-0 text-balance"
        >
         {skillName(id)}
        </Typography>
       </Link>
      </Card>
     </li>
    ))}
   </ul>
  </nav>
 );
}
