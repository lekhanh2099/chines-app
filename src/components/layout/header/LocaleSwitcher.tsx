"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { defaultAppLocale } from "@/i18n/config";
import { usePathname, useRouter } from "@/i18n/navigation";

export function LocaleSwitcher({ inProfileMenu = false }: { inProfileMenu?: boolean }) {
 const locale = useLocale();
 const tCommon = useTranslations("Common");
 const pathname = usePathname();
 const router = useRouter();

 if (locale === defaultAppLocale) return null;

 return (
  <Button
   type="button"
   variant={inProfileMenu ? "menu" : "ghost"}
   size={inProfileMenu ? "menu" : "sm"}
   align={inProfileMenu ? "start" : "center"}
   onClick={() => {
    const { search, hash } = window.location;
    router.replace(`${pathname}${search}${hash}`, { locale: defaultAppLocale });
   }}
  >
   <Languages data-icon="inline-start" aria-hidden="true" />
   {tCommon(`locales.${defaultAppLocale}`)}
  </Button>
 );
}
