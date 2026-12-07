"use client";

import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { Languages, LockKeyhole, Search, SlidersHorizontal, WifiOff } from "lucide-react";
import { type User } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";
import { useSelector } from "@tanstack/react-store";
import { toast } from "sonner";

import { useClientSession } from "@/components/providers/QueryProvider";
import { Badge } from "@/components/ui/display/badge";
import { Button } from "@/components/ui/actions/button";
import {
 BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import { Tabs, TabsContent } from "@/components/ui/navigation/tabs";
import { Switch } from "@/components/ui/forms/switch";
import { Typography } from "@/components/ui/display/typography";
import { useSearchParams } from "next/navigation";
import { usePathname } from "@/i18n/navigation";
import { appShellStore } from "@/stores/shell/app-shell-store";
import { dictionaryLookupStore } from "@/stores/dictionary/dictionary-lookup-store";
import { focusModeStore } from "@/stores/shell/focus-mode-store";
import { globalSearchStore } from "@/stores/search/global-search-store";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";
import { navigationPendingStore } from "@/stores/shell/navigation-pending-store";
import {
 AppHeaderBreadcrumb,
 AppHeaderBreadcrumbItem,
 AppHeaderBreadcrumbLink,
 AppHeaderBreadcrumbPage,
 AppHeaderBreadcrumbSeparator,
} from "./app-header-breadcrumb";
import { FocusModeRouteGuard } from "../navigation/FocusModeRouteGuard";
import { NotificationBell } from "./NotificationBell";
import { ProfileSettingsMenu } from "./ProfileSettingsMenu";

type BreadcrumbMessageKey =
 | "breadcrumbs.study"
 | "breadcrumbs.reader"
 | "breadcrumbs.notebook"
 | "breadcrumbs.settings"
 | "breadcrumbs.radicals"
 | "breadcrumbs.hanzihome"
 | "breadcrumbs.htmlArtifacts"
 | "breadcrumbs.apiDocs"
 | "breadcrumbs.notes"
 | "breadcrumbs.sharedNote";

type SimpleHeaderBreadcrumb = {
 labelKey: BreadcrumbMessageKey;
 parent?: {
  labelKey: BreadcrumbMessageKey;
  href: string;
 };
};

type HeaderProps = {
 actions?: ReactNode;
 quickSettingsExtras?: ReactNode;
 quickListeningExtras?: ReactNode;
};

export function Header({ actions, quickSettingsExtras, quickListeningExtras }: HeaderProps = {}) {
 const { user } = useClientSession();
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const isNavPending = useSelector(navigationPendingStore, (state) => state.isPending);
 useSelector(dictionaryLookupStore, (state) => state.overrides);
 const lookupEnabled = dictionaryLookupStore.actions.isEnabled(pathname);
 const { setEnabled: setLookupEnabled, hydrate: hydrateLookupSettings } =
  dictionaryLookupStore.actions;
 const focusModeEnabled = useSelector(focusModeStore, (state) => state.enabled);
 const { setEnabled: setFocusModeEnabled } = focusModeStore.actions;
 const headerToolbarContent = useSelector(headerToolbarStore, (state) => state.content);
 const simpleBreadcrumb = getSimpleHeaderBreadcrumb(pathname);

 useEffect(() => {
  navigationPendingStore.actions.finishNavigation();
 }, [pathname, searchParams]);

 useEffect(() => {
  hydrateLookupSettings();
 }, [hydrateLookupSettings]);

 useEffect(() => {
  const handleKeyDown = (event: KeyboardEvent) => {
   if ((event.metaKey || event.ctrlKey) && event.key === "k") {
    event.preventDefault();
    globalSearchStore.actions.openSearch();
   }
  };

  document.addEventListener("keydown", handleKeyDown);
  return () => document.removeEventListener("keydown", handleKeyDown);
 }, []);

 if (isContentFullscreen) return <FocusModeRouteGuard />;

 return (
  <>
   <FocusModeRouteGuard />
   <header className="nova-shell-header sticky top-0 z-50 flex h-12 w-full max-w-full min-w-0 shrink-0 items-center overflow-hidden border-b border-border-subtle px-2 sm:h-14 sm:px-5 lg:px-7">
    {isNavPending ? (
     <div
      role="progressbar"
      aria-label="Navigation in progress"
      aria-busy="true"
      className="nav-progress-line"
     />
    ) : null}
    <div className="grid h-12 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 sm:h-14 sm:gap-3">
     <HeaderContextArea toolbarContent={headerToolbarContent} simpleBreadcrumb={simpleBreadcrumb} />

     <HeaderUtilityArea
      hideSearch={pathname === "/reader"}
      focusModeEnabled={focusModeEnabled}
      user={user}
      lookupEnabled={lookupEnabled}
      onOpenSearch={globalSearchStore.actions.openSearch}
      onLookupEnabledChange={(enabled) => setLookupEnabled(pathname, enabled)}
      onFocusModeEnabledChange={setFocusModeEnabled}
      actions={actions}
      quickSettingsExtras={quickSettingsExtras}
      quickListeningExtras={quickListeningExtras}
     />
    </div>
   </header>
  </>
 );
}

function HeaderContextArea({
 toolbarContent,
 simpleBreadcrumb,
}: {
 toolbarContent: ReactNode;
 simpleBreadcrumb: SimpleHeaderBreadcrumb | null;
}) {
 if (toolbarContent) {
  return (
   <div className="flex min-w-0 items-center gap-1.5 overflow-hidden sm:gap-2">
    {toolbarContent}
   </div>
  );
 }

 if (simpleBreadcrumb) return <SimpleRouteBreadcrumb breadcrumb={simpleBreadcrumb} />;
 return <div className="min-w-0" />;
}

function SimpleRouteBreadcrumb({ breadcrumb }: { breadcrumb: SimpleHeaderBreadcrumb }) {
 const t = useTranslations("Shell");
 const label = t(breadcrumb.labelKey);

 return (
  <AppHeaderBreadcrumb className="hidden min-w-0 md:inline-flex">
   {breadcrumb.parent ? (
    <>
     <AppHeaderBreadcrumbItem>
      <AppHeaderBreadcrumbLink href={breadcrumb.parent.href} title={t(breadcrumb.parent.labelKey)}>
       {t(breadcrumb.parent.labelKey)}
      </AppHeaderBreadcrumbLink>
     </AppHeaderBreadcrumbItem>
     <AppHeaderBreadcrumbSeparator />
    </>
   ) : null}
   <AppHeaderBreadcrumbItem className="min-w-0">
    <AppHeaderBreadcrumbPage title={label}>{label}</AppHeaderBreadcrumbPage>
   </AppHeaderBreadcrumbItem>
  </AppHeaderBreadcrumb>
 );
}

function getSimpleHeaderBreadcrumb(pathname: string): SimpleHeaderBreadcrumb | null {
 if (pathname === "/reader") {
  return {
   parent: { labelKey: "breadcrumbs.study", href: "/hanzihome" },
   labelKey: "breadcrumbs.reader",
  };
 }
 if (pathname === "/notebook") return { labelKey: "breadcrumbs.notebook" };
 if (pathname === "/settings") return { labelKey: "breadcrumbs.settings" };
 if (pathname === "/radicals") return { labelKey: "breadcrumbs.radicals" };
 if (pathname === "/hanzihome") return { labelKey: "breadcrumbs.hanzihome" };
 if (pathname === "/html-artifacts") return { labelKey: "breadcrumbs.htmlArtifacts" };
 if (pathname === "/api-docs") return { labelKey: "breadcrumbs.apiDocs" };
 if (pathname.startsWith("/note/")) {
  return {
   parent: { labelKey: "breadcrumbs.notes", href: "/notes" },
   labelKey: "breadcrumbs.sharedNote",
  };
 }
 return null;
}

function HeaderUtilityArea({
 hideSearch,
 focusModeEnabled,
 user,
 lookupEnabled,
 onOpenSearch,
 onLookupEnabledChange,
 onFocusModeEnabledChange,
 actions,
 quickSettingsExtras,
 quickListeningExtras,
}: {
 hideSearch: boolean;
 focusModeEnabled: boolean;
 user?: User | null;
 lookupEnabled: boolean;
 onOpenSearch: () => void;
 onLookupEnabledChange: (enabled: boolean) => void;
 onFocusModeEnabledChange: (enabled: boolean) => void;
 actions?: ReactNode;
 quickSettingsExtras?: ReactNode;
 quickListeningExtras?: ReactNode;
}) {
 const t = useTranslations("Shell");
 const [settingsTab, setSettingsTab] = useState("reading");
 const readingSettings = useSelector(headerToolbarStore, (state) => state.readingSettings);
 const listeningSettings = useSelector(headerToolbarStore, (state) => state.listeningSettings);
 const studyControlsLabel = t("header.studyControls");

 return (
  <div className="relative z-10 flex min-w-0 shrink-0 items-center justify-end gap-0.5 sm:gap-1.5">
   {!hideSearch ? (
    <Button
     type="button"
     variant="ghost"
     onClick={onOpenSearch}
     aria-label={t("header.openSearch")}
     title={t("header.search")}
     size="icon"
     className="tactile:lg:hidden"
    >
     <Search />
    </Button>
   ) : null}

   {focusModeEnabled ? <FocusModePill /> : null}
   <ConnectionStatus />
   <NotificationBell />

   {actions}

   <BasePopover.Root>
    <BasePopover.Trigger
     render={
      <Button
       type="button"
       variant="ghost"
       size="icon"
       id="header-quick-settings-trigger"
       aria-label={studyControlsLabel}
       title={studyControlsLabel}
      />
     }
    >
     <SlidersHorizontal />
    </BasePopover.Trigger>
    <BasePopover.Portal>
     <BasePopoverPositioner side="bottom" align="end" sideOffset={6} collisionPadding={8}>
      <BasePopoverPopup variant="profile" aria-label={studyControlsLabel}>
       <Tabs
        value={settingsTab}
        onValueChange={setSettingsTab}
        underline
        items={[
         { key: "reading", label: t("header.displayTab") },
         { key: "listening", label: t("header.listeningTab") },
         { key: "general", label: t("header.generalTab") },
        ]}
        aria-label={studyControlsLabel}
        className="grid gap-2"
        layout="fill"
       >
        <TabsContent value="reading" className="grid gap-2">
         {readingSettings ?? quickSettingsExtras}
        </TabsContent>
        <TabsContent value="listening" className="grid gap-2">
         {listeningSettings}
         {listeningSettings ? null : quickListeningExtras}
        </TabsContent>
        <TabsContent value="general" className="grid">
         <label className="flex min-h-10 min-w-0 items-center justify-between gap-2 px-2 [@media(pointer:coarse)]:min-h-11">
          <Typography as="span" variant="bodySmall" className="flex items-center gap-2">
           <Languages className="size-4" />
           {t("header.pageLookup")}
          </Typography>
          <Switch
           checked={lookupEnabled}
           onCheckedChange={onLookupEnabledChange}
           aria-label={t("header.pageLookup")}
          />
         </label>
         <label className="flex min-h-10 min-w-0 items-center justify-between gap-2 px-2 [@media(pointer:coarse)]:min-h-11">
          <Typography as="span" variant="bodySmall" className="flex items-center gap-2">
           <LockKeyhole className="size-4" />
           {t("header.focusMode")}
          </Typography>
          <Switch
           checked={focusModeEnabled}
           aria-label={t("header.focusMode")}
           onCheckedChange={(enabled) => {
            if (enabled && !focusModeEnabled)
             toast.warning(t("header.focusModeWarning"), { duration: 5200 });
            onFocusModeEnabledChange(enabled);
           }}
          />
         </label>
        </TabsContent>
       </Tabs>
      </BasePopoverPopup>
     </BasePopoverPositioner>
    </BasePopover.Portal>
   </BasePopover.Root>
   <ProfileSettingsMenu user={user} focusModeEnabled={focusModeEnabled} className="lg:hidden" />
  </div>
 );
}

function FocusModePill() {
 const t = useTranslations("Shell");
 return (
  <Badge
   variant="warning"
   size="md"
   className="hidden sm:inline-flex"
   title={t("header.focusModeActive")}
  >
   <LockKeyhole />
   {t("header.focusModeShort")}
  </Badge>
 );
}

function subscribeOnlineStatus(callback: () => void) {
 window.addEventListener("online", callback);
 window.addEventListener("offline", callback);
 return () => {
  window.removeEventListener("online", callback);
  window.removeEventListener("offline", callback);
 };
}

function getOnlineSnapshot() {
 return navigator.onLine;
}

function getServerOnlineSnapshot() {
 return true;
}

function ConnectionStatus() {
 const t = useTranslations("Shell.header");
 const isOnline = useSyncExternalStore(
  subscribeOnlineStatus,
  getOnlineSnapshot,
  getServerOnlineSnapshot,
 );

 if (isOnline) return null;

 return (
  <Badge
   variant="warning"
   size="sm"
   className="gap-1 animate-in fade-in duration-300"
   title={t("connectionLost")}
  >
   <WifiOff />
   <span className="hidden md:inline">{t("connectionLost")}</span>
  </Badge>
 );
}
