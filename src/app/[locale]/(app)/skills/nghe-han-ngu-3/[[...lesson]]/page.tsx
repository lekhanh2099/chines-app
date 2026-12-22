import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { BusinessChineseStudyWorkspace } from "@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace";
import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";
import {
 resolveTextbookPage,
 textbookPageParams,
} from "@/features/hanzihome/static-json/textbook-lesson-page";
import { resolveRouteLocale } from "@/i18n/route-locale";

type LessonPageProps = Pick<PageProps<"/[locale]/skills/nghe-han-ngu-3/[[...lesson]]">, "params">;

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("listeningQ3") };
}

export function generateStaticParams() {
 return textbookPageParams("nghe-han-ngu-3");
}

export default async function ListeningQ3Page({ params }: LessonPageProps) {
 const page = resolveTextbookPage("nghe-han-ngu-3", (await params).lesson, getTextbookLesson);
 if (!page) notFound();

 return <BusinessChineseStudyWorkspace key={page.lesson.id} {...page} />;
}
