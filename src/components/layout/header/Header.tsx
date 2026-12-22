"use client";

import { type ReactNode, Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { LockKeyhole, Search, SlidersHorizontal, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSelector } from "@tanstack/react-store";
import { toast } from "sonner";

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
import { usePathname } from "@/i18n/navigation";
import { appShellStore } from "@/stores/shell/app-shell-store";
import { focusModeStore } from "@/stores/shell/focus-mode-store";
import { globalSearchStore } from "@/stores/search/global-search-store";
import { headerToolbarStore } from "@/stores/shell/header-toolbar-store";
import { navigationPendingStore } from "@/stores/shell/navigation-pending-store";
import { readingFocusStore, selectReadingFocusActive } from "@/stores/shell/reading-focus-store";
import {
 AppHeaderBreadcrumb,
 AppHeaderBreadcrumbItem,
 AppHeaderBreadcrumbLink,
 AppHeaderBreadcrumbPage,
 AppHeaderBreadcrumbSeparator,
} from "./app-header-breadcrumb";
import { FocusModeRouteGuard } from "../navigation/FocusModeRouteGuard";
import { RouteChangeListener } from "../navigation/RouteChangeListener";
import { navigationItems } from "../navigation/navigation-config";
import { NotificationBell } from "./NotificationBell";

type SimpleHeaderBreadcrumb = {
 label: string;
 parent?: {
  label: string;
  href: string;
 };
};

type HeaderProps = {
 actions?: ReactNode;
 quickSettingsExtras?: ReactNode;
 quickListeningExtras?: ReactNode;
};

export function Header({ actions, quickSettingsExtras, quickListeningExtras }: HeaderProps = {}) {
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const isReadingFocused = useSelector(readingFocusStore, selectReadingFocusActive);
 const pathname = usePathname();
 const isNavPending = useSelector(navigationPendingStore, (state) => state.isPending);
 const focusModeEnabled = useSelector(focusModeStore, (state) => state.enabled);
 const { setEnabled: setFocusModeEnabled } = focusModeStore.actions;
 const headerToolbarContent = useSelector(headerToolbarStore, (state) => state.content);
 const simpleBreadcrumb = useSimpleHeaderBreadcrumb(pathname);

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

 const routeAgents = (
  <>
   <RouteChangeListener onRouteChange={navigationPendingStore.actions.finishNavigation} />
   <Suspense fallback={null}>
    <FocusModeRouteGuard />
   </Suspense>
  </>
 );
 if (isContentFullscreen) return routeAgents;

 return (
  <>
   {routeAgents}
   <header className="nova-shell-header sticky top-0 z-50 flex h-12 w-full max-w-full min-w-0 shrink-0 items-center overflow-hidden border-b border-border-subtle px-1.5 sm:h-14 sm:px-2 lg:px-3">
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
      showSearch={isReadingFocused}
      focusModeEnabled={focusModeEnabled}
      onOpenSearch={globalSearchStore.actions.openSearch}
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
 return (
  <AppHeaderBreadcrumb className="inline-flex min-w-0">
   {breadcrumb.parent ? (
    <>
     <AppHeaderBreadcrumbItem>
      <AppHeaderBreadcrumbLink href={breadcrumb.parent.href} title={breadcrumb.parent.label}>
       {breadcrumb.parent.label}
      </AppHeaderBreadcrumbLink>
     </AppHeaderBreadcrumbItem>
     <AppHeaderBreadcrumbSeparator />
    </>
   ) : null}
   <AppHeaderBreadcrumbItem className="min-w-0">
    <AppHeaderBreadcrumbPage title={breadcrumb.label}>{breadcrumb.label}</AppHeaderBreadcrumbPage>
   </AppHeaderBreadcrumbItem>
  </AppHeaderBreadcrumb>
 );
}

/**
 * The page title for routes that do not publish their own breadcrumb. Sidebar destinations use
 * their sidebar name, so the header always agrees with the highlighted row.
 */
function useSimpleHeaderBreadcrumb(pathname: string): SimpleHeaderBreadcrumb | null {
 const t = useTranslations("Shell");

 const navigationItem = Object.values(navigationItems).find((item) => item.href === pathname);
 if (navigationItem) return { label: t(navigationItem.messageKey) };

 const settings = { label: t("navigation.items.settings"), href: "/settings" };
 const humanities = { label: t("navigation.items.humanities"), href: "/humanities" };
 if (pathname === "/tts") return { parent: settings, label: t("navigation.items.tts") };
 if (pathname === "/data-quality") {
  return { parent: settings, label: t("navigation.items.dataQuality") };
 }
 if (pathname === "/api-docs") return { parent: settings, label: t("navigation.items.apiDocs") };
 if (pathname === "/humanities/poetry") {
  return { parent: humanities, label: t("breadcrumbs.humanitiesPoetry") };
 }
 if (pathname === "/humanities/history") {
  return { parent: humanities, label: t("breadcrumbs.humanitiesHistory") };
 }
 if (pathname === "/more") return { label: t("breadcrumbs.more") };
 if (pathname === "/more/account") {
  return {
   parent: { label: t("breadcrumbs.more"), href: "/more" },
   label: t("breadcrumbs.account"),
  };
 }
 if (pathname.startsWith("/note/")) {
  return {
   parent: { label: t("navigation.items.notes"), href: "/notes" },
   label: t("breadcrumbs.sharedNote"),
  };
 }
 return null;
}

function HeaderUtilityArea({
 showSearch,
 focusModeEnabled,
 onOpenSearch,
 onFocusModeEnabledChange,
 actions,
 quickSettingsExtras,
 quickListeningExtras,
}: {
 /** The sidebar owns search; the header offers it only while reading focus hides the sidebar. */
 showSearch: boolean;
 focusModeEnabled: boolean;
 onOpenSearch: () => void;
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
   {showSearch ? (
    <Button
     type="button"
     variant="ghost"
     onClick={onOpenSearch}
     aria-label={t("header.openSearch")}
     title={t("header.search")}
     size="icon"
     className="hidden lg:inline-flex"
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
       className="hidden lg:inline-flex"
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
