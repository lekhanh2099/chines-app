"use client";

import { useContext, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
 ChevronLeft,
 LaptopMinimal,
 LogOut,
 Settings,
 ShieldCheck,
 Smartphone,
} from "lucide-react";

import {
 getAccountProfile,
 signOutLocalSession,
 signOutOtherSessions,
} from "@/components/layout/header/profile-account";
import { PageContainer } from "@/components/layout/workspace/page-container";
import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import { Button } from "@/components/ui/actions/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/display/avatar";
import { Badge } from "@/components/ui/display/badge";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { Separator } from "@/components/ui/layout/separator";
import { Link } from "@/i18n/navigation";

export function MobileAccountPageView() {
 const locale = useLocale();
 const t = useTranslations("Shell");
 const tCommon = useTranslations("Common");
 const session = useOptionalClientSession();
 const queryClient = useContext(QueryClientContext);
 const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
 const [isSigningOutOthers, setIsSigningOutOthers] = useState(false);
 const [isSigningOut, setIsSigningOut] = useState(false);

 const profile = getAccountProfile(session?.user ?? null, {
  missingEmail: t("profile.missingEmail"),
  defaultName: t("profile.defaultName"),
  locale,
 });
 const showAvatar = Boolean(profile.avatarUrl && failedAvatarUrl !== profile.avatarUrl);

 const handleLogoutOthers = async () => {
  if (!session || isSigningOutOthers) return;
  setIsSigningOutOthers(true);
  try {
   await signOutOtherSessions({
    supabase: session.supabase,
    onSuccess: () => {},
    failedMessage: t("profile.logoutOthersFailed"),
    successMessage: t("profile.logoutOthersSuccess"),
   });
  } finally {
   setIsSigningOutOthers(false);
  }
 };

 const handleLogout = async () => {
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

 return (
  <PageContainer>
   <div className="grid w-full gap-4 pb-4">
    <div className="flex items-center gap-2.5">
     <Button
      variant="outline"
      size="icon"
      asChild
      aria-label={t("morePage.account.backToMore")}
      title={t("morePage.account.backToMore")}
     >
      <Link href="/more">
       <ChevronLeft />
      </Link>
     </Button>
     <Typography as="h1" variant="pageTitle">
      {t("morePage.account.title")}
     </Typography>
    </div>

    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
     <Card variant="section" padding="lg" className="grid gap-4">
      <div className="flex items-center gap-3">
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
       <div className="grid min-w-0 flex-1 gap-0.5">
        <Typography as="h2" variant="cardTitle" clamp="one">
         {profile.name}
        </Typography>
        <Typography as="p" variant="caption" tone="muted" weight="medium" clamp="one">
         {profile.email}
        </Typography>
       </div>
      </div>

      <Separator />

      <dl className="grid gap-3">
       <div className="flex items-center justify-between gap-3">
        <Typography as="dt" variant="bodySmall" tone="muted">
         {t("morePage.account.emailLabel")}
        </Typography>
        <Typography as="dd" variant="bodySmall" tone="default" weight="semibold" clamp="one">
         {profile.email}
        </Typography>
       </div>
       <div className="flex items-center justify-between gap-3">
        <Typography as="dt" variant="bodySmall" tone="muted">
         {t("morePage.account.providerLabel")}
        </Typography>
        <dd>
         <Badge variant="default" size="sm">
          <ShieldCheck />
          {profile.providerLabel}
         </Badge>
        </dd>
       </div>
      </dl>

      <Button variant="outline" size="touch" asChild className="w-full">
       <Link href="/settings?section=app">
        <Settings data-icon="inline-start" />
        {t("morePage.account.openSettings")}
       </Link>
      </Button>
     </Card>

     <div className="grid gap-4">
      <Card variant="section" padding="lg" className="grid gap-3">
       <Typography as="h2" variant="cardTitle">
        {t("morePage.account.sessionsTitle")}
       </Typography>

       <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
         <IconTile tone="accent" size="md">
          <Smartphone className="size-5" />
         </IconTile>
         <div className="grid min-w-0 gap-0.5">
          <Typography as="p" variant="label" clamp="one">
           {t("morePage.account.currentDevice")}
          </Typography>
          <Typography as="p" variant="caption" tone="muted" weight="medium">
           {t("morePage.account.activeSession")}
          </Typography>
         </div>
        </div>
        <Badge variant="accent" size="sm">
         {t("morePage.account.thisDeviceBadge")}
        </Badge>
       </div>

       <Separator />

       <Typography as="p" variant="bodySmall" tone="muted">
        {t("morePage.account.signOutOthersDescription")}
       </Typography>

       <Button
        type="button"
        variant="outline"
        size="touch"
        className="w-full"
        disabled={!session || isSigningOutOthers}
        onClick={handleLogoutOthers}
       >
        <LaptopMinimal data-icon="inline-start" />
        {tCommon("actions.signOutOthers")}
       </Button>
      </Card>

      <Button
       type="button"
       variant="destructive"
       size="touch"
       className="w-full"
       disabled={!session || isSigningOut}
       onClick={handleLogout}
      >
       <LogOut data-icon="inline-start" />
       {tCommon("actions.signOut")}
      </Button>
     </div>
    </div>
   </div>
  </PageContainer>
 );
}
