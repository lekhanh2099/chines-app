"use client";

import { Search, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/display/badge";
import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import {
 Dialog,
 DialogBody,
 DialogContent,
 DialogDescription,
 DialogFooter,
 DialogHeader,
 DialogTitle,
} from "@/components/ui/overlays/dialog";
import { Input } from "@/components/ui/forms/input";
import { Typography } from "@/components/ui/display/typography";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Link } from "@/i18n/navigation";
import {
 removeAllDailyReadingArticles,
 removeDailyReadingArticle,
} from "@/features/daily-reading/local/daily-reading-storage.client";
import type { DailyReading } from "@/features/daily-reading/model/daily-reading.schemas";
import { getDailyReadingLearningSummary } from "@/features/daily-reading/model/daily-reading-view-model";
import {
 getTopicTranslationKey,
 learningStatusVariant,
} from "@/features/daily-reading/components/daily-reading-library-utils";

type DeleteTarget = { kind: "article"; article: DailyReading } | { kind: "all" } | null;

type DailyReadingArticleListProps = {
 libraryCount: number;
 filteredArticles: readonly DailyReading[];
 articleSearchQuery: string;
 onArticleSearchQueryChange(value: string): void;
 readingHref(id: string): string;
 dateFormatter: Intl.DateTimeFormat;
};

export function DailyReadingArticleList({
 libraryCount,
 filteredArticles,
 articleSearchQuery,
 onArticleSearchQueryChange,
 readingHref,
 dateFormatter,
}: DailyReadingArticleListProps) {
 const t = useTranslations("DailyReading");
 const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);

 function confirmDelete() {
  try {
   if (deleteTarget?.kind === "article") {
    const removed = removeDailyReadingArticle(deleteTarget.article.id);
    if (removed) toast.success(t("management.toast.articleDeleted"));
   } else if (deleteTarget?.kind === "all") {
    const removed = removeAllDailyReadingArticles();
    toast.success(t("management.toast.allDeleted", { count: removed }));
   }
   setDeleteTarget(null);
  } catch (error) {
   toast.error(error instanceof Error ? error.message : t("management.toast.deleteFailed"));
  }
 }

 const deleteTitle =
  deleteTarget?.kind === "all"
   ? t("management.confirmAllTitle")
   : t("management.confirmArticleTitle");
 const deleteDescription =
  deleteTarget?.kind === "all"
   ? t("management.confirmAllDescription", { count: libraryCount })
   : deleteTarget?.kind === "article"
     ? t("management.confirmArticleDescription", {
        title: deleteTarget.article.article.titleZh,
       })
     : "";

 return (
  <div className="grid gap-3">
   {libraryCount > 0 ? (
    <Card
     variant="subtle"
     padding="sm"
     className="flex min-w-0 flex-wrap items-center justify-between gap-2.5"
    >
     <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Typography
       variant="caption"
       tone="muted"
       weight="bold"
       tracking="wide"
       transform="uppercase"
       className="hidden sm:inline"
      >
       {t("library.tabs.articles")}
      </Typography>
      <Typography variant="bodySmall" tone="secondary" weight="semibold">
       {t("library.articleCount", { count: libraryCount })}
      </Typography>
      <div className="relative min-w-[150px] sm:min-w-[220px]">
       <Input
        type="search"
        density="compact"
        adornment="start"
        value={articleSearchQuery}
        onChange={(e) => onArticleSearchQueryChange(e.target.value)}
        placeholder={t("library.searchPlaceholder")}
        aria-label={t("library.searchPlaceholder")}
       />
       <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
      {articleSearchQuery ? (
       <Typography variant="caption" tone="secondary">
        {t("library.searchResults", { count: filteredArticles.length })}
       </Typography>
      ) : null}
     </div>

     <div className="flex flex-wrap items-center gap-2">
      <Button
       type="button"
       variant="destructive"
       size="toolbar"
       onClick={() => setDeleteTarget({ kind: "all" })}
      >
       <Trash2 data-icon="inline-start" />
       {t("management.deleteAll")}
      </Button>
     </div>
    </Card>
   ) : null}

   {filteredArticles.length === 0 && articleSearchQuery ? (
    <Card variant="subtle" padding="lg" className="text-center">
     <Typography variant="bodySmall" tone="muted">
      {t("library.noSearchResults", { query: articleSearchQuery })}
     </Typography>
    </Card>
   ) : null}

   {libraryCount === 0 ? (
    <Card variant="subtle" padding="lg" className="grid gap-2">
     <Typography weight="bold">{t("empty.title")}</Typography>
     <Typography variant="bodySmall" tone="muted">
      {t("empty.description")}
     </Typography>
    </Card>
   ) : (
    filteredArticles.map((reading) => (
     <DailyReadingArticleCard
      key={reading.id}
      reading={reading}
      href={readingHref(reading.id)}
      dateFormatter={dateFormatter}
      onDelete={() => setDeleteTarget({ kind: "article", article: reading })}
     />
    ))
   )}

   <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
    <DialogContent size="sm">
     <DialogHeader>
      <DialogTitle>{deleteTitle}</DialogTitle>
      <DialogDescription>{deleteDescription}</DialogDescription>
     </DialogHeader>
     <DialogBody>
      <Typography variant="bodySmall" tone="muted">
       {t("management.historyPreserved")}
      </Typography>
     </DialogBody>
     <DialogFooter>
      <Button type="button" variant="outline" size="toolbar" onClick={() => setDeleteTarget(null)}>
       {t("management.cancel")}
      </Button>
      <Button type="button" variant="destructive" size="toolbar" onClick={confirmDelete}>
       {t("management.confirmDelete")}
      </Button>
     </DialogFooter>
    </DialogContent>
   </Dialog>
  </div>
 );
}

function DailyReadingArticleCard({
 reading,
 href,
 dateFormatter,
 onDelete,
}: {
 reading: DailyReading;
 href: string;
 dateFormatter: Intl.DateTimeFormat;
 onDelete(): void;
}) {
 const t = useTranslations("DailyReading");
 const translation =
  reading.enrichment.translation.status === "ready" ? reading.enrichment.translation.data : null;
 const learning = getDailyReadingLearningSummary(reading);
 const learningLabel = learning.complete
  ? t("library.article.learningComplete")
  : learning.ready > 0
    ? t("library.article.learningPending", {
       ready: learning.ready,
       total: learning.total,
      })
    : t("library.article.sourceOnly");

 return (
  <Card variant="default" padding="md" className="min-w-0">
   <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
    <Link href={href} prefetch={false} className="group grid min-w-0 gap-1.5">
     <Typography variant="caption" tone="muted" weight="medium">
      {dateFormatter.format(new Date(reading.capturedAt))} · {reading.source.publisher}
     </Typography>
     <HanziText as="h3" size="card" clamp="two" weight="bold">
      {reading.article.titleZh}
     </HanziText>
     {translation !== null ? (
      <Typography variant="bodySmall" tone="secondary" clamp="two">
       {translation.titleVi}
      </Typography>
     ) : null}
     <div className="flex min-w-0 flex-wrap items-center gap-2">
      {reading.classification.targetLevel !== null ? (
       <Badge variant="warning" size="sm" casing="natural">
        {reading.classification.targetLevel}
       </Badge>
      ) : null}
      <Badge size="sm" casing="natural">
       {t(getTopicTranslationKey(reading.classification.topic))}
      </Badge>
      <Typography variant="caption" tone="muted">
       {t("sample.minutes", { count: reading.estimatedMinutes })}
      </Typography>
     </div>
    </Link>

    <div className="flex min-w-0 items-center justify-between gap-2 lg:justify-end">
     <Badge variant={learningStatusVariant(reading)} size="sm" casing="natural">
      {learningLabel}
     </Badge>
     <Button
      type="button"
      variant="ghost"
      size="icon-toolbar"
      onClick={onDelete}
      aria-label={t("management.deleteArticle")}
      title={t("management.deleteArticle")}
     >
      <Trash2 />
     </Button>
    </div>
   </div>
  </Card>
 );
}
