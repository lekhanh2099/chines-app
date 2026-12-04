import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Auth.actions");
 return { title: t("login") };
}

export default function LoginLayout({ children }: LayoutProps<"/[locale]/login">) {
 return children;
}
