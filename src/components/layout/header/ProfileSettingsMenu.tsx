"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { LaptopMinimal, LogOut, Mail, ShieldCheck } from "lucide-react";

import {
 getAccountProfile,
 signOutLocalSession,
 signOutOtherSessions,
} from "@/components/layout/header/profile-account";
import { useClientSession } from "@/components/providers/QueryProvider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/display/avatar";
import { Badge } from "@/components/ui/display/badge";
import {
 BasePopover as Popover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { cn } from "@/lib/utils";

type ProfileSettingsMenuProps = {
 user?: User | null;
 focusModeEnabled: boolean;
 className?: string;
};

export function ProfileSettingsMenu({
 user,
 focusModeEnabled,
 className,
}: ProfileSettingsMenuProps) {
 const locale = useLocale();
 const tCommon = useTranslations("Common");
 const tShell = useTranslations("Shell");
 const queryClient = useQueryClient();
 const { supabase, isResolved } = useClientSession();
 const [open, setOpen] = useState(false);
 const profile = getAccountProfile(user, {
  missingEmail: tShell("profile.missingEmail"),
  defaultName: tShell("profile.defaultName"),
  locale,
 });
 const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
 const showAvatar = Boolean(profile.avatarUrl && failedAvatarUrl !== profile.avatarUrl);

 const handleLogoutOthers = () =>
  signOutOtherSessions({
   supabase,
   onSuccess: () => setOpen(false),
   failedMessage: tShell("profile.logoutOthersFailed"),
   successMessage: tShell("profile.logoutOthersSuccess"),
  });

 const handleLogout = () =>
  signOutLocalSession({
   supabase,
   queryClient,
   locale,
   onSuccess: () => setOpen(false),
   failedMessage: tShell("profile.logoutFailed"),
   successMessage: tShell("profile.logoutSuccess"),
  });

 return (
  <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
   <Popover.Trigger
    disabled={!isResolved}
    render={
     <Button
      variant={focusModeEnabled ? "warning" : "ghost"}
      size="icon"
      className={cn("shrink-0", className)}
     />
    }
    aria-label={tShell("profile.open")}
    title={tShell("profile.title")}
   >
    <Avatar size="sm" tone={focusModeEnabled ? "neutral" : "accent"}>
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
   </Popover.Trigger>
   <Popover.Portal>
    <BasePopoverPositioner
     side="bottom"
     align="end"
     sideOffset={10}
     collisionPadding={12}
     positionMethod="fixed"
    >
     <BasePopoverPopup initialFocus={false} finalFocus={false} variant="profile">
      <div className="flex items-center gap-3 border-b border-border-default px-3 py-3">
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
       <div className="min-w-0 flex-1">
        <Typography as="p" variant="label" tone="default" weight="black" clamp="one">
         {profile.name}
        </Typography>
        <Typography
         as="p"
         variant="caption"
         tone="muted"
         weight="semibold"
         clamp="one"
         className="flex items-center gap-1.5"
        >
         <Mail className="size-3 shrink-0" />
         <Typography as="span" clamp="one">
          {profile.email}
         </Typography>
        </Typography>
       </div>
       <Badge variant="default" size="sm">
        <ShieldCheck />
        {profile.providerLabel}
       </Badge>
      </div>

      <div className="grid gap-1 p-2">
       <Button
        type="button"
        variant="menu"
        size="menu"
        align="start"
        className="w-full"
        onClick={handleLogoutOthers}
       >
        <LaptopMinimal data-icon="inline-start" />
        {tCommon("actions.signOutOthers")}
       </Button>
       <Button
        type="button"
        variant="menuDestructive"
        size="menu"
        align="start"
        className="w-full"
        onClick={handleLogout}
       >
        <LogOut data-icon="inline-start" />
        {tCommon("actions.signOut")}
       </Button>
      </div>
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </Popover.Portal>
  </Popover.Root>
 );
}
