"use client";

import { BookOpenCheck, FileText } from "lucide-react";
import { useTranslations } from "next-intl";

import { PageContainer } from "@/components/layout/workspace/page-container";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { UnifiedVocabStudyHub } from "@/features/hanzihome/components/review/UnifiedVocabStudyHub";
import type { TextbookBookSummary } from "@/features/hanzihome/static-json/textbook-catalog";
import { ContinueLearningPanel } from "@/features/home/components/ContinueLearningPanel";
import { useHomeLessonTitle, useHomeModuleLabel } from "@/features/home/components/HomePrimitives";
import { RecentNotesPanel } from "@/features/home/components/RecentNotesPanel";
import { pickContinueItems } from "@/features/home/home-continue";
import { useHomeDashboard } from "@/features/home/hooks/useHomeDashboard";
import { ContinueStrip, type ContinueItem } from "@/features/skills-hub/components/ContinueStrip";
import { SkillLaunchGrid } from "@/features/skills-hub/components/SkillLaunchGrid";
import { useSkillContinueItems } from "@/features/skills-hub/hooks/useSkillContinueItems";
import { useSkillPlaces } from "@/features/skills-hub/hooks/useSkillPlaces";
import { Link } from "@/i18n/navigation";

/**
 * Home reads top-down: the places the learner stopped at in every part of the app, the skills to
 * open, then the textbooks being studied beside the PiP study hub and the recently updated notes.
 */
export function HomeDashboard({
 textbooks,
 listeningBook,
}: {
 textbooks: TextbookBookSummary[];
 listeningBook?: TextbookBookSummary;
}) {
 const t = useTranslations("Home");
 const moduleLabel = useHomeModuleLabel();
 const lessonTitle = useHomeLessonTitle();
 const dashboard = useHomeDashboard(textbooks);
 const { places, isPending: arePlacesPending } = useSkillPlaces(listeningBook);
 const skillItems = useSkillContinueItems(places);

 if (dashboard.isLoading || arePlacesPending) {
  return (
   <PageContainer>
    <AppLoading variant="page" />
   </PageContainer>
  );
 }

 const [latestBook] = dashboard.resumeBooks;
 const bookItems: ContinueItem[] = latestBook?.lesson
  ? [
     {
      id: latestBook.id,
      href: latestBook.lesson.href,
      source: latestBook.title,
      icon: BookOpenCheck,
      tone: "accent",
      title: lessonTitle(latestBook.lesson),
      where: moduleLabel(latestBook.lesson.module),
      at: dashboard.studiedAt?.[latestBook.id],
     },
    ]
  : [];
 const [latestNote] = dashboard.recentNotes;
 const noteItems: ContinueItem[] = latestNote
  ? [
     {
      id: latestNote.id,
      href: `/notes/${latestNote.id}`,
      source: t("continueStrip.note"),
      icon: FileText,
      tone: "neutral",
      title: latestNote.title || t("notes.untitled"),
      where: t("continueStrip.reopenNote"),
      at: latestNote.updated_at,
     },
    ]
  : [];

 return (
  <PageContainer>
   <div className="grid w-full min-w-0 gap-4">
    <Typography as="h1" variant="pageTitle" className="sr-only">
     {t("page.title")}
    </Typography>
    <ContinueStrip
     title={t("continueStrip.title")}
     action={t("continueStrip.action")}
     items={pickContinueItems({ bookItems, skillItems, noteItems })}
    />
    <section className="grid min-w-0 gap-2">
     <div className="flex min-w-0 items-center justify-between gap-3">
      <Typography as="h2" variant="cardTitle">
       {t("skills.title")}
      </Typography>
      <Button variant="link" size="inline" asChild>
       <Link href="/skills">{t("skills.viewAll")}</Link>
      </Button>
     </div>
     <SkillLaunchGrid />
    </section>

    <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(22rem,1fr)] xl:items-start">
     <ContinueLearningPanel
      books={dashboard.resumeBooks}
      studiedAt={dashboard.studiedAt}
      unavailable={dashboard.catalogUnavailable}
     />
     <div
      className="grid min-w-0 grid-cols-1 gap-4"
      aria-label={t("page.overviewAria")}
      role="complementary"
     >
      <UnifiedVocabStudyHub />
      <RecentNotesPanel
       notes={dashboard.recentNotes}
       loading={dashboard.recentNotesLoading}
       unavailable={dashboard.recentNotesUnavailable}
       onRetry={dashboard.retryRecentNotes}
      />
     </div>
    </div>
   </div>
  </PageContainer>
 );
}
