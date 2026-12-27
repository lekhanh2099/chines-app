"use client";

import { useTranslations } from "next-intl";

import { PageContainer } from "@/components/layout/workspace/page-container";
import { Typography } from "@/components/ui/display/typography";
import type { TextbookBookSummary } from "@/features/hanzihome/static-json/textbook-catalog";

import { ContinueStrip } from "./components/ContinueStrip";
import { SkillGroupList } from "./components/SkillGroupList";
import { SkillLaunchGrid } from "./components/SkillLaunchGrid";
import { SkillsHubReadingSection } from "./components/SkillsHubReadingSection";
import { SkillsHubVideoSection } from "./components/SkillsHubVideoSection";
import { SkillsHubWeekStrip } from "./components/SkillsHubWeekStrip";
import { useSkillContinueItems } from "./hooks/useSkillContinueItems";
import { useSkillPlaces } from "./hooks/useSkillPlaces";

const MAX_CONTINUE_ITEMS = 4;

export function SkillsHubPage({ listeningBook }: { listeningBook?: TextbookBookSummary }) {
 const t = useTranslations("SkillsHub");
 const { places, isPending } = useSkillPlaces(listeningBook);
 const continueItems = useSkillContinueItems(places);

 return (
  <PageContainer>
   <div className="grid min-w-0 gap-4">
    <Typography as="h1" variant="pageTitle" className="sr-only">
     {t("header.title")}
    </Typography>
    <ContinueStrip
     title={t("continue.title")}
     action={t("continue.action")}
     items={isPending ? [] : continueItems.slice(0, MAX_CONTINUE_ITEMS)}
     aside={<SkillsHubWeekStrip />}
    />
    <section className="grid min-w-0 gap-2">
     <Typography as="h2" variant="cardTitle">
      {t("groups.title")}
     </Typography>
     {/* Both are in the HTML, so that neither jumps into the other once the page has loaded. */}
     <div className="hidden min-w-0 lg:block">
      <SkillGroupList places={places} />
     </div>
     <div className="min-w-0 lg:hidden">
      <SkillLaunchGrid />
     </div>
    </section>
    <SkillsHubVideoSection />
    <SkillsHubReadingSection />
   </div>
  </PageContainer>
 );
}
