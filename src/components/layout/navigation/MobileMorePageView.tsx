"use client";

import { useContext, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { useSelector } from "@tanstack/react-store";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, LockKeyhole, LogOut, Moon, Search, Sun, UserRound } from "lucide-react";
import { toast } from "sonner";

import { getAccountProfile, signOutLocalSession } from "@/components/layout/header/profile-account";
import {
 navigationItems,
 type NavigationItemConfig,
 type NavigationItemId,
} from "@/components/layout/navigation/navigation-config";
import { useTheme } from "@/components/layout/theme/ThemeProvider";
import { PageContainer } from "@/components/layout/workspace/page-container";
import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import { ActionCard } from "@/components/ui/actions/action-card";
import { Button } from "@/components/ui/actions/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/display/avatar";
import { IconTile, type IconTileProps } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { globalSearchStore } from "@/stores/search/global-search-store";
import { focusModeStore } from "@/stores/shell/focus-mode-store";
import { navigationPendingStore } from "@/stores/shell/navigation-pending-store";

const studyReferenceItemIds = [
 "radicals",
 "inspector",
 "hskReading",
 "hskGrammar",
 "humanities",
] satisfies readonly NavigationItemId[];

const personalLinkItemIds = ["personalLearning", "notebook"] satisfies readonly NavigationItemId[];

function MoreLinkTile({
 href,
 label,
 icon: Icon,
 tone = "accent",
 isPending,
}: {
 href: string;
 label: string;
 icon: NavigationItemConfig["icon"];
 tone?: IconTileProps["tone"];
 isPending: boolean;
}) {
 return (
  <Button
   variant="ghost"
   size="tile"
   wrap="normal"
   asChild
   aria-busy={isPending ? "true" : undefined}
   className={cn("w-full min-w-0", isPending && "pointer-events-none opacity-80")}
  >
   <Link
    href={href}
    onClick={() => {
     navigationPendingStore.actions.startNavigation(href);
    }}
   >
    <IconTile tone={tone} size="lg">
     <Icon className="size-5" />
    </IconTile>
    <Typography
     as="span"
     variant="caption"
     tone="default"
     weight="medium"
     align="center"
     leading="snug"
     clamp="two"
    >
     {label}
    </Typography>
   </Link>
  </Button>
 );
}

function MoreActionTile({
 label,
 icon: Icon,
 tone = "neutral",
 active = false,
 destructive = false,
 disabled = false,
 pressed,
 onClick,
}: {
 label: string;
 icon: NavigationItemConfig["icon"];
 tone?: IconTileProps["tone"];
 active?: boolean;
 destructive?: boolean;
 disabled?: boolean;
 pressed?: boolean;
 onClick: () => void;
}) {
 return (
  <Button
   type="button"
   variant={active ? "navigationActive" : "ghost"}
   size="tile"
   wrap="normal"
   aria-pressed={pressed}
   disabled={disabled}
   onClick={onClick}
   className="w-full min-w-0"
  >
   <IconTile tone={tone} size="lg">
    <Icon className="size-5" />
   </IconTile>
   <Typography
    as="span"
    variant="caption"
    tone={destructive ? "danger" : active ? "primary" : "default"}
    weight={active ? "semibold" : "medium"}
    align="center"
    leading="snug"
    clamp="two"
   >
    {label}
   </Typography>
  </Button>
 );
}

export function MobileMorePageView({ canManageContent }: { canManageContent: boolean }) {
 const locale = useLocale();
 const t = useTranslations("Shell");
 const tCommon = useTranslations("Common");
 const { theme, toggleTheme } = useTheme();
 const session = useOptionalClientSession();
 const queryClient = useContext(QueryClientContext);
 const focusModeEnabled = useSelector(focusModeStore, (state) => state.enabled);
 const pendingHref = useSelector(navigationPendingStore, (state) => state.pendingHref);
 const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
 const [isSigningOut, setIsSigningOut] = useState(false);

 const profile = getAccountProfile(session?.user ?? null, {
  missingEmail: t("profile.missingEmail"),
  defaultName: t("profile.defaultName"),
  locale,
 });
 const showAvatar = Boolean(profile.avatarUrl && failedAvatarUrl !== profile.avatarUrl);

 const studyItems: readonly NavigationItemId[] = canManageContent
  ? [...studyReferenceItemIds, "htmlArtifacts"]
  : studyReferenceItemIds;

 const handleToggleFocusMode = () => {
  if (!focusModeEnabled) {
   toast.warning(t("header.focusModeWarning"), { duration: 5200 });
  }
  focusModeStore.actions.setEnabled(!focusModeEnabled);
 };

 const handleSignOut = async () => {
  if (!session || isSigningOut) return;
  setIsSigningOut(true);
  try {
   await signOutLocalSession({
    supabase: session.supabase,
    queryClient,
    locale,
    onSuccess: () => {},
    failedMessage: t("profile.logoutFailed"),
    successMessage: t("profile.logoutSuccess"),
   });
  } finally {
   setIsSigningOut(false);
  }
 };

 const settingsItem = navigationItems.settings;

 return (
  <PageContainer>
   <div className="grid w-full gap-4 pb-4">
    <Typography as="h1" variant="pageTitle" className="sr-only">
     {t("morePage.title")}
    </Typography>

    <ActionCard asChild padding="lg" className="w-full">
     <Link
      href="/more/account"
      aria-label={t("morePage.accountCardAria")}
      onClick={() => navigationPendingStore.actions.startNavigation("/more/account")}
     >
      <span className="flex w-full min-w-0 items-center gap-3">
       <Avatar size="lg" tone="accent">
        {showAvatar && profile.avatarUrl ? (
         <AvatarImage
          src={profile.avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailedAvatarUrl(profile.avatarUrl)}
         />
        ) : null}
        <AvatarFallback>{profile.initial}</AvatarFallback>
       </Avatar>
       <span className="grid min-w-0 flex-1 gap-0.5">
        <Typography as="span" variant="cardTitle" clamp="one">
         {profile.name}
        </Typography>
        <Typography as="span" variant="caption" tone="muted" weight="medium" clamp="one">
         {profile.email} · {profile.providerLabel}
        </Typography>
       </span>
       <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-foreground-muted" />
      </span>
     </Link>
    </ActionCard>

    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
     <section className="grid gap-2">
      <Typography as="h2" variant="label" tone="secondary" className="px-1">
       {t("morePage.sections.studyAndReference")}
      </Typography>
      <Card variant="section" padding="lg">
       <nav aria-label={t("morePage.sections.studyAndReference")}>
        <ul className="grid grid-cols-4 gap-x-1 gap-y-3 sm:grid-cols-5 lg:grid-cols-4">
         <li className="min-w-0">
          <MoreActionTile
           label={t("morePage.actions.search")}
           icon={Search}
           tone="accent"
           onClick={globalSearchStore.actions.openSearch}
          />
         </li>
         {studyItems.map((itemId) => {
          const item = navigationItems[itemId];
          return (
           <li key={itemId} className="min-w-0">
            <MoreLinkTile
             href={item.href}
             label={t(item.messageKey)}
             icon={item.icon}
             tone="accent"
             isPending={pendingHref === item.href}
            />
           </li>
          );
         })}
        </ul>
       </nav>
      </Card>
     </section>

     <section className="grid gap-2">
      <Typography as="h2" variant="label" tone="secondary" className="px-1">
       {t("morePage.sections.personal")}
      </Typography>
      <Card variant="section" padding="lg">
       <ul className="grid grid-cols-4 gap-x-1 gap-y-3 sm:grid-cols-5 lg:grid-cols-4">
        {personalLinkItemIds.map((itemId) => {
         const item = navigationItems[itemId];
         return (
          <li key={itemId} className="min-w-0">
           <MoreLinkTile
            href={item.href}
            label={t(item.messageKey)}
            icon={item.icon}
            tone="accent"
            isPending={pendingHref === item.href}
           />
          </li>
         );
        })}

        <li className="min-w-0">
         <MoreLinkTile
          href="/more/account"
          label={t("morePage.actions.account")}
          icon={UserRound}
          tone="accent"
          isPending={pendingHref === "/more/account"}
         />
        </li>

        <li className="min-w-0">
         <MoreLinkTile
          href={settingsItem.href}
          label={t(settingsItem.messageKey)}
          icon={settingsItem.icon}
          tone="accent"
          isPending={pendingHref === settingsItem.href}
         />
        </li>

        <li className="min-w-0">
         <MoreActionTile
          label={t("header.darkThemeShort")}
          icon={theme === "dark" ? Moon : Sun}
          tone={theme === "dark" ? "accent" : "neutral"}
          active={theme === "dark"}
          pressed={theme === "dark"}
          onClick={toggleTheme}
         />
        </li>

        <li className="min-w-0">
         <MoreActionTile
          label={t("header.focusModeShort")}
          icon={LockKeyhole}
          tone={focusModeEnabled ? "warning" : "neutral"}
          active={focusModeEnabled}
          pressed={focusModeEnabled}
          onClick={handleToggleFocusMode}
         />
        </li>

        <li className="min-w-0">
         <MoreActionTile
          label={tCommon("actions.signOut")}
          icon={LogOut}
          tone="danger"
          destructive
          disabled={!session || isSigningOut}
          onClick={handleSignOut}
         />
        </li>
       </ul>
      </Card>
     </section>
    </div>
   </div>
  </PageContainer>
 );
}
