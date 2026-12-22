"use client";

import { useTranslations } from "next-intl";

import { AccountAvatar } from "@/components/layout/header/AccountAvatar";
import { useAccountSession } from "@/components/layout/header/use-account-session";
import { SettingsRow, SettingsRowGroup } from "@/components/patterns/settings-row";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";

export function AccountSettingsSection() {
 const t = useTranslations("Shell.morePage.account");
 const tCommon = useTranslations("Common");
 const { profile, canSignOut, canSignOutOthers, signOut, signOutOthers } = useAccountSession();

 return (
  <div className="grid gap-6">
   <div className="flex min-w-0 items-center gap-3">
    <AccountAvatar profile={profile} size="lg" />
    <div className="grid min-w-0 gap-0.5">
     <Typography as="p" variant="cardTitle" clamp="one">
      {profile.name}
     </Typography>
     <Typography as="p" variant="bodySmall" tone="muted" clamp="one">
      {profile.email}
     </Typography>
    </div>
   </div>

   <SettingsRowGroup>
    <SettingsRow label={t("providerLabel")}>
     <Typography as="p" variant="bodySmall" tone="muted">
      {profile.providerLabel}
     </Typography>
    </SettingsRow>
   </SettingsRowGroup>

   <SettingsRowGroup title={t("sessionsTitle")}>
    <SettingsRow label={t("currentDevice")} description={t("activeSession")}>
     <Button
      type="button"
      variant="outline"
      size="toolbar"
      disabled={!canSignOut}
      onClick={() => void signOut()}
     >
      {tCommon("actions.signOut")}
     </Button>
    </SettingsRow>
    <SettingsRow label={t("otherDevices")} description={t("signOutOthersDescription")}>
     <Button
      type="button"
      variant="outline"
      size="toolbar"
      disabled={!canSignOutOthers}
      onClick={() => void signOutOthers()}
     >
      {tCommon("actions.signOutOthers")}
     </Button>
    </SettingsRow>
   </SettingsRowGroup>
  </div>
 );
}
