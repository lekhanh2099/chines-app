import { useTranslations } from "next-intl";

import { AppLoading } from "@/components/ui/feedback/app-loading";

/** Instant placeholder shown inside the app shell while the next route streams in. */
export function AppRouteLoading() {
 const t = useTranslations("Shell.workspace");
 return (
  <div className="hanzihome-static-page flex min-h-0 flex-1 items-center justify-center">
   <AppLoading variant="page" label={t("loading")} />
  </div>
 );
}
