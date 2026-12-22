"use client";

import { useTranslations } from "next-intl";
import { LaptopMinimal, LogOut, Settings, ShieldCheck, Smartphone } from "lucide-react";

import { AccountAvatar } from "@/components/layout/header/AccountAvatar";
import { useAccountSession } from "@/components/layout/header/use-account-session";
import { PageContainer } from "@/components/layout/workspace/page-container";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { Separator } from "@/components/ui/layout/separator";
import { Link } from "@/i18n/navigation";

export function MobileAccountPageView() {
 const t = useTranslations("Shell");
 const tCommon = useTranslations("Common");
 const { profile, canSignOut, canSignOutOthers, signOut, signOutOthers } = useAccountSession();

 return (
  <PageContainer>
   <div className="grid w-full gap-4 pb-4">
    <Typography as="h1" variant="pageTitle" className="sr-only">
     {t("morePage.account.title")}
    </Typography>

    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
     <Card variant="section" padding="lg" className="grid gap-4">
      <div className="flex items-center gap-3">
       <AccountAvatar profile={profile} size="lg" />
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
       <Link href="/settings">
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
        disabled={!canSignOutOthers}
        onClick={() => void signOutOthers()}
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
       disabled={!canSignOut}
       onClick={() => void signOut()}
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
