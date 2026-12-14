import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RadicalsPageView } from "@/features/hanzihome/RadicalsPageView";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("radicals") };
}

export default function RadicalsPage() {
 return <RadicalsPageView />;
}
