import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BusinessChineseStudyWorkspace } from "@/features/hanzihome/components/business-chinese/BusinessChineseStudyWorkspace";
import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";
import {
 resolveTextbookPage,
 textbookPageParams,
} from "@/features/hanzihome/static-json/textbook-lesson-page";

export const metadata: Metadata = {
 title: "Nhịp cầu Hán ngữ",
};

export function generateStaticParams() {
 return textbookPageParams("nhip-cau");
}

export default async function ChineseBridgePage({
 params,
}: Pick<PageProps<"/[locale]/hsk/nhip-cau-han-ngu/[[...lesson]]">, "params">) {
 const page = resolveTextbookPage("nhip-cau", (await params).lesson, getTextbookLesson);
 if (!page) notFound();

 return <BusinessChineseStudyWorkspace key={page.lesson.id} {...page} />;
}
