"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronsUpDown, LaptopMinimal, LogOut, Palette, Settings } from "lucide-react";

import { AccountAvatar } from "@/components/layout/header/AccountAvatar";
import { useAccountSession } from "@/components/layout/header/use-account-session";
import { useTheme } from "@/components/layout/theme/ThemeProvider";
import { ThemeModeSchema, ThemePaletteSchema } from "@/components/layout/theme/theme-contract";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuSeparator,
 DropdownMenuSub,
 DropdownMenuSubContent,
 DropdownMenuSubTrigger,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlays/tooltip";
import { Link } from "@/i18n/navigation";

export function SidebarSettingsMenu({
 collapsed,
 active = false,
}: {
 collapsed: boolean;
 active?: boolean;
}) {
 const tCommon = useTranslations("Common");
 const tShell = useTranslations("Shell");
 const tAppearance = useTranslations("Settings.appearance");
 const { mode, palette, setMode, setPalette } = useTheme();
 const { hasUser, profile, canSignOut, canSignOutOthers, signOut, signOutOthers } =
  useAccountSession();
 const [open, setOpen] = useState(false);
 const settingsLabel = tShell("navigation.items.settings");
 const triggerLabel = hasUser ? `${profile.name} · ${settingsLabel}` : settingsLabel;

 const trigger = (
  <DropdownMenuTrigger asChild>
   <Button
    variant="tactileNav"
    size={collapsed ? "icon-sm" : "menu"}
    align={collapsed ? "center" : "between"}
    data-active={active || open ? true : undefined}
    className={collapsed ? "w-10" : "w-full min-w-0"}
    aria-label={hasUser ? tShell("profile.open") : settingsLabel}
    title={collapsed ? undefined : triggerLabel}
   >
    {hasUser ? (
     <AccountAvatar profile={profile} size={collapsed ? "xs" : "sm"} />
    ) : (
     <Settings aria-hidden="true" />
    )}
    {collapsed ? null : (
     <>
      <span className="grid min-w-0 flex-1 text-left">
       <span className="truncate">{hasUser ? profile.name : settingsLabel}</span>
       {hasUser ? (
        <Typography as="span" variant="caption" tone="muted" clamp="one">
         {profile.providerLabel}
        </Typography>
       ) : null}
      </span>
      <ChevronsUpDown aria-hidden="true" className="text-foreground-muted" />
     </>
    )}
   </Button>
  </DropdownMenuTrigger>
 );

 return (
  <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
   {collapsed ? (
    <Tooltip open={open ? false : undefined}>
     <TooltipTrigger asChild>{trigger}</TooltipTrigger>
     <TooltipContent side="right">{triggerLabel}</TooltipContent>
    </Tooltip>
   ) : (
    trigger
   )}
   <DropdownMenuContent
    side={collapsed ? "right" : "top"}
    align={collapsed ? "end" : "start"}
    collisionPadding={8}
    width="md"
    aria-label={triggerLabel}
   >
    {hasUser ? (
     <Typography
      as="p"
      variant="bodySmall"
      tone="muted"
      clamp="one"
      className="px-2.5 py-2"
      title={profile.email}
     >
      {profile.email}
     </Typography>
    ) : null}
    <DropdownMenuItem asChild>
     <Link href="/settings?section=app">
      <Settings />
      {settingsLabel}
     </Link>
    </DropdownMenuItem>
    <DropdownMenuSub>
     <DropdownMenuSubTrigger>
      <Palette />
      {tAppearance("title")}
     </DropdownMenuSubTrigger>
     <DropdownMenuSubContent width="md" collisionPadding={8}>
      <DropdownMenuRadioGroup
       value={mode}
       onValueChange={(value) => setMode(ThemeModeSchema.parse(value))}
       aria-label={tAppearance("modeAria")}
       className="grid grid-cols-3 gap-1 rounded-lg bg-surface-muted p-0.5 shadow-tactile-inset"
      >
       {ThemeModeSchema.options.map((value) => (
        <DropdownMenuRadioItem
         key={value}
         value={value}
         indicator="segment"
         onSelect={(event) => event.preventDefault()}
        >
         {tAppearance(
          value === ThemeModeSchema.enum.system ? "modes.systemCompact" : `modes.${value}`,
         )}
        </DropdownMenuRadioItem>
       ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuRadioGroup
       value={palette}
       onValueChange={(value) => setPalette(ThemePaletteSchema.parse(value))}
       aria-label={tAppearance("paletteAria")}
      >
       {ThemePaletteSchema.options.map((value) => (
        <DropdownMenuRadioItem
         key={value}
         value={value}
         indicator="end"
         onSelect={(event) => event.preventDefault()}
        >
         <span className="theme-palette-swatch" data-theme-swatch={value} aria-hidden="true" />
         {tAppearance(`palettes.${value}.label`)}
        </DropdownMenuRadioItem>
       ))}
      </DropdownMenuRadioGroup>
     </DropdownMenuSubContent>
    </DropdownMenuSub>
    {hasUser ? (
     <>
      <DropdownMenuSeparator />
      <DropdownMenuItem disabled={!canSignOutOthers} onSelect={() => void signOutOthers()}>
       <LaptopMinimal />
       {tCommon("actions.signOutOthers")}
      </DropdownMenuItem>
      <DropdownMenuItem disabled={!canSignOut} onSelect={() => void signOut()}>
       <LogOut />
       {tCommon("actions.signOut")}
      </DropdownMenuItem>
     </>
    ) : null}
   </DropdownMenuContent>
  </DropdownMenu>
 );
}
