"use client";

import type { JsonFieldValue } from "@/types/json";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, LaptopMinimal, LogOut, Mail, Palette, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { useClientSession } from "@/components/providers/QueryProvider";
import { useTheme } from "@/components/layout/theme/ThemeProvider";
import {
 ThemeModeSchema,
 ThemePaletteSchema,
 UiStyleSchema,
} from "@/components/layout/theme/theme-contract";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/display/avatar";
import { Badge } from "@/components/ui/display/badge";
import {
 BasePopover as Popover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import { Button } from "@/components/ui/actions/button";
import { Switch } from "@/components/ui/forms/switch";
import { Typography } from "@/components/ui/display/typography";
import { defaultAppLocale, isAppLocale, localizePathname } from "@/i18n/config";
import { LocaleSwitcher } from "./LocaleSwitcher";

type ProfileSettingsMenuProps = {
 user?: User | null;
 focusModeEnabled: boolean;
};

function readMetadataText(user: ProfileSettingsMenuProps["user"], keys: string[]) {
 for (const key of keys) {
  const value: JsonFieldValue = user?.user_metadata?.[key];
  if (typeof value === "string" && value.trim()) return value.trim();
 }
 return null;
}

function getProfile(
 user: ProfileSettingsMenuProps["user"],
 options: { missingEmail: string; defaultName: string; locale: string },
) {
 const email = user?.email ?? options.missingEmail;
 const emailName = user?.email?.split("@")[0] || options.defaultName;
 const name = readMetadataText(user, ["full_name", "name", "display_name"]) ?? emailName;
 const avatarCandidate = readMetadataText(user, ["avatar_url", "picture"]);
 const avatarUrl = avatarCandidate?.startsWith("https://") ? avatarCandidate : null;
 const provider =
  typeof user?.app_metadata?.provider === "string" ? user.app_metadata.provider : null;

 return {
  name,
  email,
  avatarUrl,
  initial: name.slice(0, 1).toLocaleUpperCase(options.locale),
  providerLabel: provider === "google" ? "Google" : provider === "email" ? "Email" : "Supabase",
 };
}

export function ProfileSettingsMenu({ user, focusModeEnabled }: ProfileSettingsMenuProps) {
 const locale = useLocale();
 const tCommon = useTranslations("Common");
 const tShell = useTranslations("Shell");
 const tAppearance = useTranslations("Settings.appearance");
 const { mode, palette, uiStyle, setMode, setPalette, setUiStyle } = useTheme();
 const queryClient = useQueryClient();
 const { supabase, isResolved } = useClientSession();
 const [open, setOpen] = useState(false);
 const [appearanceOpen, setAppearanceOpen] = useState(false);
 const profile = getProfile(user, {
  missingEmail: tShell("profile.missingEmail"),
  defaultName: tShell("profile.defaultName"),
  locale,
 });
 const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
 const showAvatar = Boolean(profile.avatarUrl && failedAvatarUrl !== profile.avatarUrl);

 const handleLogoutOthers = async () => {
  const { error } = await supabase.auth.signOut({ scope: "others" });

  if (error) {
   toast.error(tShell("profile.logoutOthersFailed"), { description: error.message });
   return;
  }

  setOpen(false);
  toast.success(tShell("profile.logoutOthersSuccess"));
 };

 const handleLogout = async () => {
  const transition = document.querySelector<HTMLDialogElement>("#zhuo-account-transition");
  if (transition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
   transition.showModal();
  }

  try {
   const { error } = await supabase.auth.signOut({ scope: "local" });

   if (error) {
    transition?.close();
    toast.error(tShell("profile.logoutFailed"), { description: error.message });
    return;
   }

   await queryClient.cancelQueries();
   queryClient.clear();
   setOpen(false);
   toast.success(tShell("profile.logoutSuccess"));
   const loginPath = localizePathname("/login", isAppLocale(locale) ? locale : defaultAppLocale);
   if (transition?.open) {
    await Promise.allSettled(
     transition.getAnimations({ subtree: true }).map((animation) => animation.finished),
    );
   }
   window.location.replace(loginPath);
  } catch (error) {
   transition?.close();
   throw error;
  }
 };

 return (
  <Popover.Root
   open={open}
   onOpenChange={(nextOpen) => {
    setOpen(nextOpen);
    if (nextOpen) setAppearanceOpen(false);
   }}
   modal={false}
  >
   <Popover.Trigger
    disabled={!isResolved}
    render={
     <Button variant={focusModeEnabled ? "warning" : "ghost"} size="icon" className="shrink-0" />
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

      <div className="grid gap-1 border-b border-border-default p-2">
       <Button
        type="button"
        variant="menu"
        size="menu"
        align="between"
        aria-expanded={appearanceOpen}
        aria-controls={appearanceOpen ? "profile-appearance" : undefined}
        onClick={() => setAppearanceOpen(!appearanceOpen)}
       >
        <span className="flex items-center gap-2.5">
         <Palette aria-hidden="true" />
         {tAppearance("title")}
        </span>
        <ChevronRight aria-hidden="true" className={appearanceOpen ? "rotate-90" : undefined} />
       </Button>
       {appearanceOpen ? (
        <div id="profile-appearance" className="grid gap-2 px-2 pb-2">
         <div role="group" aria-label={tAppearance("modeAria")} className="grid grid-cols-3 gap-1">
          {ThemeModeSchema.options.map((value) => (
           <Button
            key={value}
            type="button"
            variant={mode === value ? "segmentedActive" : "ghost"}
            size="compact"
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
           >
            {tAppearance(
             value === ThemeModeSchema.enum.system ? "modes.systemCompact" : `modes.${value}`,
            )}
           </Button>
          ))}
         </div>
         <div
          role="group"
          aria-label={tAppearance("paletteAria")}
          className="grid grid-cols-2 gap-1"
         >
          {ThemePaletteSchema.options.map((value) => (
           <Button
            key={value}
            type="button"
            variant={value === palette ? "segmentedActive" : "ghost"}
            size="compact"
            align="start"
            className="min-w-0"
            aria-pressed={value === palette}
            title={tAppearance(`palettes.${value}.label`)}
            onClick={() => setPalette(value)}
           >
            <span className="theme-palette-swatch" data-theme-swatch={value} aria-hidden="true" />
            <Typography as="span" variant="caption" tone="inherit" clamp="one" className="min-w-0">
             {tAppearance(`palettes.${value}.label`)}
            </Typography>
           </Button>
          ))}
         </div>
         <label className="flex min-h-10 items-center justify-between gap-2 px-2">
          <Typography as="span" variant="bodySmall">
           {tAppearance("tactileUi")}
          </Typography>
          <Switch
           checked={uiStyle === UiStyleSchema.enum.tactile}
           onCheckedChange={(checked) =>
            setUiStyle(checked ? UiStyleSchema.enum.tactile : UiStyleSchema.enum.classic)
           }
          />
         </label>
        </div>
       ) : null}
      </div>

      <div className="grid gap-1 p-2">
       <LocaleSwitcher inProfileMenu />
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
