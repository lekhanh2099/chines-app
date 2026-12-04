import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";

import { AppLogoMark } from "@/components/layout/navigation/AppLogoMark";
import { focusRingClassName } from "@/components/ui/focus-ring";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function BrandWordmark({
 className,
 onClick,
}: {
 className?: ComponentProps<typeof Link>["className"];
 onClick?: ComponentProps<typeof Link>["onClick"];
}) {
 const t = useTranslations("Shell.navigation.items");
 return (
  <Link
   href="/"
   onClick={onClick}
   aria-label={t("home")}
   className={cn(
    "group/brand inline-flex items-center font-extrabold tracking-tight select-none text-foreground outline-none",
    "rounded-lg py-1 px-1.5 transition-colors",
    focusRingClassName,
    className,
   )}
  >
   <AppLogoMark />
  </Link>
 );
}
