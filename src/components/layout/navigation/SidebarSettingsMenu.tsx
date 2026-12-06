"use client";

import { useContext, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
 ChevronRight,
 LaptopMinimal,
 LogOut,
 Mail,
 Palette,
 Settings,
 ShieldCheck,
} from "lucide-react";

import { LocaleSwitcher } from "@/components/layout/header/LocaleSwitcher";
import {
 getAccountProfile,
 signOutLocalSession,
 signOutOtherSessions,
} from "@/components/layout/header/profile-account";
import { useTheme } from "@/components/layout/theme/ThemeProvider";
import {
 ThemeModeSchema,
 ThemePaletteSchema,
 UiStyleSchema,
} from "@/components/layout/theme/theme-contract";
import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import { Button } from "@/components/ui/actions/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/display/avatar";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { Switch } from "@/components/ui/forms/switch";
import { Separator } from "@/components/ui/layout/separator";
import {
 BasePopover as Popover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlays/tooltip";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function SidebarSettingsMenu({
 collapsed,
 tactile = false,
 active = false,
}: {
 collapsed: boolean;
 tactile?: boolean;
 active?: boolean;
}) {
 const locale = useLocale();
 const tCommon = useTranslations("Common");
 const tShell = useTranslations("Shell");
 const tAppearance = useTranslations("Settings.appearance");
 const { mode, palette, uiStyle, setMode, setPalette, setUiStyle } = useTheme();
 const session = useOptionalClientSession();
 const queryClient = useContext(QueryClientContext);
 const user = session?.user ?? null;
 const [open, setOpen] = useState(false);
 const [appearanceOpen, setAppearanceOpen] = useState(false);
 const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
 const settingsLabel = tShell("navigation.items.settings");
 const dock = collapsed && tactile;
 const profile = user
  ? getAccountProfile(user, {
     missingEmail: tShell("profile.missingEmail"),
     defaultName: tShell("profile.defaultName"),
     locale,
    })
  : null;
 const showAvatar = Boolean(profile?.avatarUrl && failedAvatarUrl !== profile.avatarUrl);
 const triggerLabel = profile ? `${profile.name} · ${settingsLabel}` : settingsLabel;
 const triggerAriaLabel = profile ? tShell("profile.open") : settingsLabel;

 const handleLogoutOthers = async () => {
  if (!session) return;
  await signOutOtherSessions({
   supabase: session.supabase,
   onSuccess: () => setOpen(false),
   failedMessage: tShell("profile.logoutOthersFailed"),
   successMessage: tShell("profile.logoutOthersSuccess"),
  });
 };

 const handleLogout = async () => {
  if (!session) return;
  await signOutLocalSession({
   supabase: session.supabase,
   queryClient,
   locale,
   onSuccess: () => setOpen(false),
   failedMessage: tShell("profile.logoutFailed"),
   successMessage: tShell("profile.logoutSuccess"),
  });
 };

 const trigger = (
  <Popover.Trigger
   render={
    <Button
     variant={dock ? "railDock" : tactile ? "tactileNav" : "navigationRail"}
     size={collapsed ? "icon-sm" : "toolbar"}
     align={collapsed ? "center" : "between"}
     data-active={active ? true : undefined}
     className={collapsed ? "w-10" : "w-full min-w-0"}
    />
   }
   aria-label={triggerAriaLabel}
   title={dock ? undefined : triggerLabel}
  >
   {profile ? (
    <>
     <span className="flex min-w-0 items-center gap-2">
      <Avatar size="xs" tone="accent">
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
      {!collapsed ? <span className="truncate">{profile.name}</span> : null}
     </span>
     {!collapsed ? (
      <Settings
       aria-hidden="true"
       className={cn("size-4 shrink-0", active ? "text-primary" : "text-foreground-muted")}
      />
     ) : null}
    </>
   ) : (
    <span className="flex min-w-0 items-center gap-2.5">
     <Settings
      aria-hidden="true"
      className={cn(
       "size-4 shrink-0",
       !dock && (active ? "text-primary" : "text-foreground-muted"),
      )}
     />
     {!collapsed ? <span className="truncate">{settingsLabel}</span> : null}
    </span>
   )}
  </Popover.Trigger>
 );

 return (
  <Popover.Root
   open={open}
   onOpenChange={(nextOpen) => {
    setOpen(nextOpen);
    if (nextOpen) setAppearanceOpen(false);
   }}
   modal={false}
  >
   {dock ? (
    <Tooltip open={open ? false : undefined}>
     <TooltipTrigger asChild>{trigger}</TooltipTrigger>
     <TooltipContent side="right">{triggerLabel}</TooltipContent>
    </Tooltip>
   ) : (
    trigger
   )}
   <Popover.Portal>
    <BasePopoverPositioner
     side={collapsed ? "right" : "top"}
     align={collapsed ? "end" : "start"}
     sideOffset={10}
     collisionPadding={12}
     positionMethod="fixed"
    >
     <BasePopoverPopup
      initialFocus={false}
      finalFocus={false}
      variant="profile"
      aria-label={triggerLabel}
     >
      {profile ? (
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
      ) : null}

      <div className="grid gap-1 p-2">
       <Button
        type="button"
        variant="menu"
        size="menu"
        align="between"
        aria-expanded={appearanceOpen}
        aria-controls={appearanceOpen ? "sidebar-settings-appearance" : undefined}
        onClick={() => setAppearanceOpen(!appearanceOpen)}
       >
        <span className="flex items-center gap-2.5">
         <Palette aria-hidden="true" />
         {tAppearance("title")}
        </span>
        <ChevronRight aria-hidden="true" className={appearanceOpen ? "rotate-90" : undefined} />
       </Button>
       {appearanceOpen ? (
        <div id="sidebar-settings-appearance" className="grid gap-2 px-2 pb-2">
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
       <LocaleSwitcher inProfileMenu />
       <Popover.Close
        nativeButton={false}
        render={
         <Button asChild variant="menu" size="quickSettings" align="start" className="w-full" />
        }
       >
        <Link href="/settings?section=app">
         <Settings />
         {tShell("header.openAllSettings")}
        </Link>
       </Popover.Close>
      </div>

      {profile ? (
       <>
        <Separator />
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
       </>
      ) : null}
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </Popover.Portal>
  </Popover.Root>
 );
}
