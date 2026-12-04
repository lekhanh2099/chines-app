import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NotebookPage } from "@/features/notebook/NotebookPage";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("notebook") };
}

export default function Page() {
 return <NotebookPage />;
}
