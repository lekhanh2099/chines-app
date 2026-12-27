"use client";

import { ChevronRight } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { Link } from "@/i18n/navigation";

import { useSkillLabels } from "../hooks/useSkillLabels";
import type { SkillPlace } from "../model/skill-places";
import { useSkillGroups } from "./SkillLaunchGrid";

const NOW_UPDATE_INTERVAL_MS = 60_000;

/** Every skill below the name of its group, with where the learner stopped in it. */
export function SkillGroupList({ places }: { places: readonly SkillPlace[] }) {
 const t = useTranslations("SkillsHub");
 const format = useFormatter();
 const now = useNow({ updateInterval: NOW_UPDATE_INTERVAL_MS });
 const { skillName, placeLabel } = useSkillLabels();

 const status = (place?: SkillPlace) => {
  if (!place) return t("groups.notOpened");
  const timeAgo = place.at ? format.relativeTime(new Date(place.at), { now }) : "";
  const where = place.title ? placeLabel(place) : "";
  return [where, timeAgo].filter(Boolean).join(" · ");
 };

 return (
  <nav aria-label={t("groups.title")} className="grid min-w-0 grid-cols-3 gap-3">
   {useSkillGroups().map((group) => (
    <Card key={group.id} variant="section" padding="sm" className="min-w-0">
     <Typography as="h3" variant="caption" tone="secondary" className="px-2.5">
      {t(`groups.${group.id}`)}
     </Typography>
     <ul className="grid min-w-0">
      {group.sections.map(({ id, href, tone, icon: SectionIcon }) => (
       <li key={id} className="min-w-0">
        <Button variant="navigation" size="menu" align="start" asChild>
         <Link
          href={href}
          prefetch={false}
          title={t(`sections.${id}.description`)}
          className="flex w-full min-w-0"
         >
          <IconTile tone={tone} size="sm">
           <SectionIcon aria-hidden="true" />
          </IconTile>
          <span className="grid min-w-0 flex-1">
           <Typography as="span" variant="label" clamp="one">
            {skillName(id)}
           </Typography>
           <Typography as="span" variant="caption" tone="muted" clamp="one">
            {status(places.find((place) => place.sectionId === id))}
           </Typography>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
         </Link>
        </Button>
       </li>
      ))}
     </ul>
    </Card>
   ))}
  </nav>
 );
}
