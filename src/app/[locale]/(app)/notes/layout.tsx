import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("notes") };
}

export default function NotesLayout({ children }: LayoutProps<"/[locale]/notes">) {
 return children;
}
