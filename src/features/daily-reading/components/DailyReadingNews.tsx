import { ArrowLeft, Check, ChevronDown, Languages } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { Link } from "@/i18n/navigation";
import { getDailyReadingNews } from "@/features/daily-reading/source/daily-reading-source.server";
import { DailyReadingNewsList } from "@/features/daily-reading/components/DailyReadingNewsList";

export async function DailyReadingNews({ language }: { language: string }) {
 const [t, news] = await Promise.all([
  getTranslations("DailyReading"),
  getDailyReadingNews(language),
 ]);
 const languages = [
  { key: "vi", label: t("news.vi") },
  { key: "zh", label: t("news.zh") },
  { key: "en", label: t("news.en") },
 ];

 const selected = languages.find(({ key }) => key === language);
 return (
  <div className="@container grid min-w-0 gap-4">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex items-center gap-2">
     <Button asChild variant="ghost" size="icon-toolbar">
      <Link
       href="/daily-reading"
       prefetch={false}
       aria-label={t("library.tabs.articles")}
       title={t("library.tabs.articles")}
      >
       <ArrowLeft />
      </Link>
     </Button>
     <Typography as="h1" variant="sectionTitle">
      {t("news.heading")}
     </Typography>
    </div>
    <DropdownMenu>
     <DropdownMenuTrigger asChild>
      <Button
       variant="outline"
       size="toolbar"
       aria-label={`${t("news.language")}, ${selected?.label}`}
      >
       <Languages data-icon="inline-start" />
       {selected?.label}
       <ChevronDown data-icon="inline-end" />
      </Button>
     </DropdownMenuTrigger>
     <DropdownMenuContent align="end">
      {languages.map(({ key, label }) => (
       <DropdownMenuItem key={key} asChild>
        <Link
         href={`/daily-reading?view=news&lang=${key}`}
         prefetch={false}
         aria-current={key === language ? "page" : undefined}
        >
         {label}
         {key === language ? <Check className="ml-auto" /> : null}
        </Link>
       </DropdownMenuItem>
      ))}
     </DropdownMenuContent>
    </DropdownMenu>
   </div>
   <Typography as="p" variant="bodySmall" tone="muted" className="sr-only">
    {language === "zh" ? t("news.studyHint") : t("news.hint")}
   </Typography>
   <DailyReadingNewsList news={news} language={language} />
  </div>
 );
}
