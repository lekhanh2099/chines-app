"use client";

import { Fragment, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSelector } from "@tanstack/react-store";
import { ChevronRight, LockKeyhole, Menu, Moon, Sun } from "lucide-react";
import { toast } from "sonner";

import { AppLogoMark } from "@/components/layout/navigation/AppLogoMark";
import { BrandWordmark } from "@/components/layout/navigation/BrandWordmark";
import { TactileSidebar } from "@/components/layout/navigation/TactileSidebar";
import {
 filterNavigationGroupsForContentCapability,
 mobileNavigationItemIds,
 mobileUtilityItemIds,
 navigationItems,
 type NavigationGroupConfig,
 type NavigationItemConfig,
 type NavigationItemId,
} from "@/components/layout/navigation/navigation-config";
import { PanelToggleButton } from "@/components/layout/workspace/panel-toggle-button";
import { Button } from "@/components/ui/actions/button";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { Separator } from "@/components/ui/layout/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlays/tooltip";
import {
 Dialog,
 DialogBody,
 DialogContent,
 DialogHeader,
 DialogTitle,
} from "@/components/ui/overlays/dialog";
import { Typography } from "@/components/ui/display/typography";
import { focusRingClassName } from "@/components/ui/focus-ring";
import { useTheme } from "@/components/layout/theme/ThemeProvider";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { appShellStore } from "@/stores/shell/app-shell-store";
import { focusModeStore } from "@/stores/shell/focus-mode-store";
import { readingFocusStore, selectReadingFocusActive } from "@/stores/shell/reading-focus-store";
import { navigationPendingStore } from "@/stores/shell/navigation-pending-store";
import { sidebarStore } from "@/stores/shell/sidebar-store";

type NavigationGroup = NavigationGroupConfig;

function matchesHref(
 pathname: string,
 searchParams: URLSearchParams,
 href: string,
 match: NavigationItemConfig["match"],
) {
 const [base, rawQuery] = href.split("?");
 if (base === undefined) return false;

 if (base === "/") return pathname === "/";

 if (rawQuery) {
  const targetParams = new URLSearchParams(rawQuery);
  if (pathname !== base) return false;
  return Array.from(targetParams.entries()).every(
   ([key, value]) => searchParams.get(key) === value,
  );
 }

 if (base === "/hanzihome") {
  return pathname === "/hanzihome" && searchParams.get("module") !== "radicals";
 }

 if (base === "/hsk") {
  return (
   pathname === "/hsk" ||
   (pathname.startsWith("/hsk/") &&
    pathname !== "/hsk/grammar" &&
    pathname !== "/hsk/han-thuong-mai" &&
    pathname !== "/hsk/nhip-cau-han-ngu" &&
    pathname !== "/hsk/doc-hieu" &&
    pathname !== "/hsk/khau-ngu-tc1")
  );
 }

 if (base === "/reader") {
  return (
   pathname === "/reader" ||
   pathname === "/reader/course" ||
   pathname.startsWith("/reader/course/") ||
   pathname === "/reader/practice" ||
   pathname.startsWith("/reader/practice/") ||
   pathname === "/reader/mock" ||
   pathname.startsWith("/reader/mock/")
  );
 }

 return match === "prefix"
  ? pathname === base || pathname.startsWith(`${base}/`)
  : pathname === base;
}

function isActive(pathname: string, searchParams: URLSearchParams, itemId: NavigationItemId) {
 if (
  itemId === "lessons" &&
  [
   navigationItems.businessChinese.href,
   navigationItems.chineseBridge.href,
   navigationItems.readingComprehension.href,
   navigationItems.spokenChinese.href,
  ].includes(pathname)
 ) {
  return false;
 }
 const item: NavigationItemConfig = navigationItems[itemId];
 return [item.href, ...(item.aliases ?? [])].some((href) =>
  matchesHref(pathname, searchParams, href, item.match ?? "exact"),
 );
}

function isAliasRoute(itemId: NavigationItemId, pathname: string) {
 const item: NavigationItemConfig = navigationItems[itemId];
 return (item.aliases ?? []).includes(pathname);
}

export function shouldBlockActiveNavigation({
 itemId,
 active,
 pathname,
 searchParams,
 isPending,
}: {
 itemId: NavigationItemId;
 active: boolean;
 pathname: string;
 searchParams: URLSearchParams;
 isPending: boolean;
}) {
 const item: NavigationItemConfig = navigationItems[itemId];
 return (
  (active &&
   !isAliasRoute(itemId, pathname) &&
   (itemId !== "lessons" || (pathname === item.href && searchParams.size === 0))) ||
  isPending
 );
}

function groupHasActiveRoute(
 group: NavigationGroup,
 pathname: string,
 searchParams: URLSearchParams,
) {
 return group.sections.some((section) =>
  section.itemIds.some((itemId) => isActive(pathname, searchParams, itemId)),
 );
}

function NavRow({
 itemId,
 active,
 collapsed,
 nested = false,
 tactile = false,
 dock = false,
 onNavigate,
}: {
 itemId: NavigationItemId;
 active: boolean;
 collapsed: boolean;
 nested?: boolean;
 tactile?: boolean;
 dock?: boolean;
 onNavigate?: () => void;
}) {
 const t = useTranslations("Shell");
 const item = navigationItems[itemId];
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const isTactileHome = tactile && itemId === "home";
 const Icon = isTactileHome ? AppLogoMark : item.icon;
 const label = t(item.messageKey);
 const pendingHref = useSelector(navigationPendingStore, (state) => state.pendingHref);
 const isPendingThisItem = pendingHref === item.href;

 const row = (
  <Button
   variant={
    dock
     ? "railDock"
     : tactile
       ? "tactileNav"
       : onNavigate
         ? active
          ? "navigationActive"
          : "navigation"
         : "navigationRail"
   }
   size={collapsed ? "icon-sm" : onNavigate ? "menu" : nested ? "compact" : "toolbar"}
   align={collapsed ? "center" : "between"}
   asChild
   aria-current={active ? "page" : undefined}
   data-active={dock && active ? true : undefined}
   aria-busy={isPendingThisItem ? "true" : undefined}
   aria-label={label}
   title={dock ? undefined : label}
   className={cn(
    collapsed ? "w-10" : "w-full min-w-0",
    isPendingThisItem && "pointer-events-none opacity-80",
   )}
  >
   <Link
    href={item.href}
    onClick={(event) => {
     if (
      shouldBlockActiveNavigation({
       itemId,
       active: dock ? isActive(pathname, searchParams, itemId) : active,
       pathname,
       searchParams,
       isPending: isPendingThisItem,
      })
     ) {
      event.preventDefault();
      return;
     }
     navigationPendingStore.actions.startNavigation(item.href);
     onNavigate?.();
    }}
   >
    <div className={cn("flex min-w-0 items-center", nested ? "gap-2" : "gap-2.5")}>
     <Icon
      className={cn(
       "shrink-0",
       nested ? "size-3.5" : "size-4",
       !dock && (active ? "text-primary" : "text-foreground-muted"),
       isTactileHome && (collapsed ? "size-9 [color-scheme:dark]" : "size-7"),
      )}
     />
     {!collapsed ? <span className="truncate">{label}</span> : null}
    </div>
    {active && !collapsed && onNavigate ? (
     <span aria-hidden="true" className="size-1.5 rounded-full bg-primary shrink-0" />
    ) : null}
   </Link>
  </Button>
 );

 if (!dock) return row;
 return (
  <Tooltip>
   <TooltipTrigger asChild>{row}</TooltipTrigger>
   <TooltipContent side="right">{label}</TooltipContent>
  </Tooltip>
 );
}

/** A folded part of the navigation: one row that opens the destinations beneath it. */
function NavDisclosure({
 id,
 label,
 icon: Icon,
 open,
 hasActiveRoute,
 onToggle,
 children,
}: {
 id: string;
 label: string;
 icon: NavigationItemConfig["icon"];
 open: boolean;
 hasActiveRoute: boolean;
 onToggle: () => void;
 children: ReactNode;
}) {
 return (
  <div className="grid content-start">
   <Button
    type="button"
    variant="navigationRail"
    size="toolbar"
    align="between"
    className="w-full min-w-0"
    aria-expanded={open}
    aria-controls={id}
    onClick={onToggle}
   >
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
     <Icon
      className={cn("size-4 shrink-0", hasActiveRoute ? "text-primary" : "text-foreground-muted")}
     />
     <Typography
      as="span"
      variant="bodySmall"
      tone={open || hasActiveRoute ? "default" : "inherit"}
      weight={hasActiveRoute ? "semibold" : "medium"}
      clamp="one"
      className="min-w-0 flex-1 text-start"
     >
      {label}
     </Typography>
    </span>
    <ChevronRight
     data-icon="inline-end"
     className={cn(
      "size-3.5 shrink-0 text-foreground-muted transition-transform duration-200",
      open && "rotate-90",
     )}
    />
   </Button>
   {/* Stays mounted so every destination remains in the document while folded. */}
   <div hidden={!open} className="pl-4.5 pt-0.5 pb-1">
    <div id={id} className="grid gap-0.5 border-l border-border-subtle pl-2.5">
     {children}
    </div>
   </div>
  </div>
 );
}

function CollapsedGroupMenu({
 group,
 pathname,
 searchParams,
}: {
 group: NavigationGroup;
 pathname: string;
 searchParams: URLSearchParams;
}) {
 const t = useTranslations("Shell");
 const pendingHref = useSelector(navigationPendingStore, (state) => state.pendingHref);
 const GroupIcon = group.icon;
 const groupLabel = t(group.messageKey);
 const active = groupHasActiveRoute(group, pathname, searchParams);

 return (
  <DropdownMenu>
   <DropdownMenuTrigger asChild>
    <Button
     type="button"
     variant="navigationRail"
     size="icon-sm"
     align="center"
     data-active={active || undefined}
     aria-label={groupLabel}
     title={groupLabel}
    >
     <GroupIcon data-icon="inline-start" className={active ? "text-primary" : undefined} />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent side="right" align="start" width="md">
    <DropdownMenuLabel>{groupLabel}</DropdownMenuLabel>
    {group.sections.map((section, sectionIndex) => (
     <Fragment key={section.id}>
      {sectionIndex > 0 ? <DropdownMenuSeparator /> : null}
      {section.collapsible || section.labelled ? (
       <DropdownMenuLabel>{t(section.messageKey)}</DropdownMenuLabel>
      ) : null}
      {section.itemIds.map((itemId) => {
       const item = navigationItems[itemId];
       const Icon = item.icon;
       const itemActive = isActive(pathname, searchParams, itemId);
       const isPendingThisItem = pendingHref === item.href;
       return (
        <DropdownMenuItem key={itemId} tone={itemActive ? "accent" : "default"} asChild>
         <Link
          href={item.href}
          aria-current={itemActive ? "page" : undefined}
          aria-busy={isPendingThisItem ? "true" : undefined}
          className={cn(isPendingThisItem && "pointer-events-none opacity-80")}
          onClick={(event) => {
           if (
            shouldBlockActiveNavigation({
             itemId,
             active: itemActive,
             pathname,
             searchParams,
             isPending: isPendingThisItem,
            })
           ) {
            event.preventDefault();
            return;
           }
           navigationPendingStore.actions.startNavigation(item.href);
          }}
         >
          <Icon aria-hidden="true" />
          <Typography as="span" clamp="one" className="min-w-0 flex-1">
           {t(item.messageKey)}
          </Typography>
         </Link>
        </DropdownMenuItem>
       );
      })}
     </Fragment>
    ))}
   </DropdownMenuContent>
  </DropdownMenu>
 );
}

export function Sidebar({ canManageContent }: { canManageContent: boolean }) {
 const t = useTranslations("Shell");
 const { uiStyle } = useTheme();
 const tactile = uiStyle === "tactile";
 const pendingHref = useSelector(navigationPendingStore, (state) => state.pendingHref);
 const visibleNavigationGroups = filterNavigationGroupsForContentCapability(canManageContent);
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const isReadingFocused = useSelector(readingFocusStore, selectReadingFocusActive);
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const isCollapsed = useSelector(sidebarStore, (state) => state.isCollapsed);
 const { toggle: toggleSidebar, hydrate: hydrateSidebar } = sidebarStore.actions;
 // Disclosure ids that contain the current route: folded groups and the folded
 // sections of the learning journey.
 const activeDisclosureIds = visibleNavigationGroups.flatMap((group) =>
  group.id === "learning"
   ? group.sections
      .filter(
       (section) =>
        section.collapsible &&
        section.itemIds.some((itemId) => isActive(pathname, searchParams, itemId)),
      )
      .map((section) => section.id)
   : groupHasActiveRoute(group, pathname, searchParams)
     ? [group.id]
     : [],
 );
 const routeKey = `${pathname}?${searchParams.toString()}`;
 const [openOverrides, setOpenOverrides] = useState<Record<string, boolean>>({});
 const [lastRouteKey, setLastRouteKey] = useState(routeKey);

 if (lastRouteKey !== routeKey) {
  setLastRouteKey(routeKey);
  // Arriving inside a disclosure the learner closed earlier opens it again.
  const reopened = activeDisclosureIds.filter((id) => openOverrides[id] === false);
  if (reopened.length > 0) {
   setOpenOverrides((prev) => ({
    ...prev,
    ...Object.fromEntries(reopened.map((id) => [id, true])),
   }));
  }
 }

 const isExpanded = (id: string) => openOverrides[id] ?? activeDisclosureIds.includes(id);
 const toggleExpanded = (id: string) => {
  const next = !isExpanded(id);
  setOpenOverrides((prev) => ({ ...prev, [id]: next }));
 };

 useEffect(() => {
  hydrateSidebar();
 }, [hydrateSidebar]);

 if (isContentFullscreen || isReadingFocused) return null;

 const expandedNavigation = (
  <div className="grid content-start gap-0.5">
   {visibleNavigationGroups.map((group) => {
    const groupLabel = t(group.messageKey);
    const rows = (itemIds: readonly NavigationItemId[], nested = false) =>
     itemIds.map((itemId) => (
      <NavRow
       key={itemId}
       itemId={itemId}
       active={isActive(pathname, searchParams, itemId)}
       collapsed={false}
       nested={nested}
       tactile={tactile}
      />
     ));
    const heading = (label: string) => (
     <Typography as="h3" variant="overline" tone="muted" className="px-2.5 pt-4 pb-1">
      {label}
     </Typography>
    );

    if (group.id !== "learning") {
     return (
      <section key={group.id} aria-label={groupLabel} className="grid content-start">
       <NavDisclosure
        id={`sidebar-group-${group.id}`}
        label={groupLabel}
        icon={group.icon}
        open={isExpanded(group.id)}
        hasActiveRoute={activeDisclosureIds.includes(group.id)}
        onToggle={() => toggleExpanded(group.id)}
       >
        {group.sections.map((section) => (
         <div key={section.id} id={`sidebar-section-${section.id}`} className="grid gap-0.5">
          {section.labelled ? heading(t(section.messageKey)) : null}
          {rows(section.itemIds, true)}
         </div>
        ))}
       </NavDisclosure>
      </section>
     );
    }

    // The learning journey stays visible: everyday destinations are listed,
    // larger libraries fold behind the same disclosure rows as the other groups.
    const firstFolded = group.sections.find((section) => section.collapsible);
    return (
     <section
      key={group.id}
      id={`sidebar-group-${group.id}`}
      aria-label={groupLabel}
      className="grid content-start gap-0.5"
     >
      {group.sections.map((section) => (
       <Fragment key={section.id}>
        {section === firstFolded ? (
         <div className="px-2.5 py-2">
          <Separator />
         </div>
        ) : null}
        {section.collapsible ? (
         <NavDisclosure
          id={`sidebar-section-${section.id}`}
          label={t(section.messageKey)}
          icon={section.icon}
          open={isExpanded(section.id)}
          hasActiveRoute={activeDisclosureIds.includes(section.id)}
          onToggle={() => toggleExpanded(section.id)}
         >
          {rows(section.itemIds, true)}
         </NavDisclosure>
        ) : (
         <div id={`sidebar-section-${section.id}`} className="grid gap-0.5">
          {section.labelled ? heading(t(section.messageKey)) : null}
          {rows(section.itemIds)}
         </div>
        )}
       </Fragment>
      ))}
     </section>
    );
   })}
  </div>
 );

 const homePending = pendingHref === "/";
 const handleHomeClick = (event: MouseEvent<HTMLAnchorElement>) => {
  if (pathname === "/" || homePending) event.preventDefault();
  else navigationPendingStore.actions.startNavigation("/");
 };
 const brand = (
  <BrandWordmark
   className={cn("min-h-11 min-w-0", homePending && "pointer-events-none opacity-80")}
   onClick={handleHomeClick}
  />
 );

 if (tactile) {
  return (
   <TactileSidebar
    isCollapsed={isCollapsed}
    toggleSidebar={toggleSidebar}
    renderDockItem={(itemId) => {
     const active =
      itemId === "settings"
       ? pathname === "/settings"
       : isActive(pathname, searchParams, itemId) ||
         (itemId === "lessons" &&
          (isAliasRoute(itemId, pathname) || activeDisclosureIds.includes("hsk-reading")));
     return (
      <NavRow
       key={itemId}
       itemId={itemId}
       active={active}
       collapsed={isCollapsed}
       tactile
       dock={isCollapsed}
      />
     );
    }}
   >
    {expandedNavigation}
   </TactileSidebar>
  );
 }

 return (
  <aside
   className={cn(
    "nova-shell-sidebar sticky top-0 hidden h-dvh min-h-0 shrink-0 flex-col overflow-hidden border-r border-border-subtle lg:flex tactile:invisible tactile:lg:h-full",
    isCollapsed ? "w-16" : "w-60",
    isCollapsed ? "tactile:lg:w-14" : "tactile:lg:w-56",
   )}
  >
   <div
    className={cn(
     "flex h-14 shrink-0 items-center border-b border-border-subtle",
     isCollapsed ? "justify-center px-2" : "justify-between gap-2 px-4",
    )}
   >
    {isCollapsed ? null : brand}
    <PanelToggleButton
     open={!isCollapsed}
     onOpenChange={toggleSidebar}
     label={t("navigation.sidebarLabel")}
     size="md"
     quiet
    />
   </div>

   <nav
    aria-label={t("navigation.aria.main")}
    className={cn(
     "min-h-0 flex-1 overflow-y-auto py-2.5 scrollbar-soft",
     isCollapsed ? "grid content-start px-1" : "px-3",
    )}
   >
    {isCollapsed ? (
     <div className="grid content-start justify-items-center gap-1.5">
      <Link
       href="/"
       aria-label={t("navigation.items.home")}
       className={cn(
        "group/brand flex size-11 min-h-11 shrink-0 items-center justify-center rounded-lg text-text-primary",
        focusRingClassName,
        homePending && "pointer-events-none opacity-80",
       )}
       onClick={handleHomeClick}
      >
       <AppLogoMark />
      </Link>
      <Separator className="w-6" />
      {visibleNavigationGroups.map((group) => (
       <CollapsedGroupMenu
        key={group.id}
        group={group}
        pathname={pathname}
        searchParams={searchParams}
       />
      ))}
     </div>
    ) : (
     expandedNavigation
    )}
   </nav>
  </aside>
 );
}

export function MobileBottomNavigation({ canManageContent }: { canManageContent: boolean }) {
 const t = useTranslations("Shell");
 const { theme, toggleTheme } = useTheme();
 const pendingHref = useSelector(navigationPendingStore, (state) => state.pendingHref);
 const visibleNavigationGroups = filterNavigationGroupsForContentCapability(canManageContent);
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const isReadingFocused = useSelector(readingFocusStore, selectReadingFocusActive);
 const focusModeEnabled = useSelector(focusModeStore, (state) => state.enabled);
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const [moreOpen, setMoreOpen] = useState(false);
 const lessonsActive =
  isActive(pathname, searchParams, "lessons") || navigationItems.lessons.aliases.includes(pathname);
 const primaryRouteActive = mobileNavigationItemIds.some((itemId) =>
  itemId === "lessons" ? lessonsActive : isActive(pathname, searchParams, itemId),
 );
 const moreActive = !primaryRouteActive;

 if (isContentFullscreen || isReadingFocused) return null;

 return (
  <>
   <nav
    aria-label={t("navigation.aria.quick")}
    className="nova-shell-header z-40 h-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] shrink-0 border-t border-border-subtle px-2 pb-[env(safe-area-inset-bottom)] lg:hidden"
   >
    <div className="mx-auto grid h-full w-full max-w-md grid-cols-5 items-center gap-0.5">
     {mobileNavigationItemIds.map((itemId) => {
      const item = navigationItems[itemId];
      const Icon = item.icon;
      const active =
       itemId === "lessons" ? lessonsActive : isActive(pathname, searchParams, itemId);
      const label = t(`navigation.mobileItems.${itemId}`);
      const isPendingThisItem = pendingHref === item.href;

      return (
       <Button
        key={itemId}
        variant="navigationRail"
        size="icon"
        asChild
        aria-current={active ? "page" : undefined}
        aria-busy={isPendingThisItem ? "true" : undefined}
        aria-label={label}
        title={label}
        className={cn("w-full min-w-0", isPendingThisItem && "pointer-events-none opacity-80")}
       >
        <Link
         href={item.href}
         onClick={(event) => {
          if (
           shouldBlockActiveNavigation({
            itemId,
            active,
            pathname,
            searchParams,
            isPending: isPendingThisItem,
           })
          ) {
           event.preventDefault();
           return;
          }
          navigationPendingStore.actions.startNavigation(item.href);
         }}
        >
         <span className="flex min-w-0 flex-col items-center gap-0.5">
          <Icon />
          <Typography as="span" variant="caption" tone="inherit" scale="micro" clamp="one">
           {label}
          </Typography>
         </span>
        </Link>
       </Button>
      );
     })}

     <Button
      type="button"
      variant="navigationRail"
      data-active={moreActive || undefined}
      size="icon"
      aria-expanded={moreOpen}
      aria-haspopup="dialog"
      aria-label={t("navigation.openAll")}
      title={t("navigation.more")}
      className="w-full min-w-0"
      onClick={() => setMoreOpen(true)}
     >
      <span className="flex min-w-0 flex-col items-center gap-0.5">
       <Menu />
       <Typography as="span" variant="caption" tone="inherit" scale="micro" clamp="one">
        {t("navigation.more")}
       </Typography>
      </span>
     </Button>
    </div>
   </nav>

   <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
    <DialogContent size="md" aria-describedby={undefined}>
     <DialogHeader>
      <DialogTitle>{t("navigation.sheetTitle")}</DialogTitle>
     </DialogHeader>
     <DialogBody>
      <div className="grid gap-2 border-b border-border-subtle pb-4 sm:grid-cols-2">
       <Typography as="h2" variant="overline" tone="muted" className="sm:col-span-2">
        {t("header.quickSettings")}
       </Typography>
       <Button
        type="button"
        variant={theme === "dark" ? "active" : "outline"}
        size="touch"
        align="start"
        aria-pressed={theme === "dark"}
        onClick={toggleTheme}
        className="w-full"
       >
        {theme === "dark" ? <Sun data-icon="inline-start" /> : <Moon data-icon="inline-start" />}
        {t("header.darkTheme")}
       </Button>
       <Button
        type="button"
        variant={focusModeEnabled ? "active" : "outline"}
        size="touch"
        align="start"
        aria-pressed={focusModeEnabled}
        onClick={() => {
         if (!focusModeEnabled) {
          toast.warning(t("header.focusModeWarning"), { duration: 5200 });
         }
         focusModeStore.actions.setEnabled(!focusModeEnabled);
        }}
        className="w-full"
       >
        <LockKeyhole data-icon="inline-start" />
        {t("header.focusMode")}
       </Button>
      </div>
      <nav aria-label={t("navigation.aria.all")} className="pt-4">
       <div className="grid gap-5 sm:grid-cols-2">
        {visibleNavigationGroups.map((group) => (
         <section
          key={group.id}
          className="grid content-start gap-2"
          aria-label={t(group.messageKey)}
         >
          <Typography variant="overline" tone="muted" weight="black" className="px-2.5">
           {t(group.messageKey)}
          </Typography>
          {group.sections.map((section) => (
           <div key={section.id} className="grid gap-1">
            {section.collapsible || section.labelled ? (
             <Typography variant="caption" tone="muted" weight="bold" className="px-2.5 pt-1">
              {t(section.messageKey)}
             </Typography>
            ) : null}
            {section.itemIds.map((itemId) => (
             <NavRow
              key={itemId}
              itemId={itemId}
              active={isActive(pathname, searchParams, itemId)}
              collapsed={false}
              onNavigate={() => setMoreOpen(false)}
             />
            ))}
           </div>
          ))}
         </section>
        ))}
        <section
         className="grid content-start gap-1.5"
         aria-label={t(navigationItems.settings.messageKey)}
        >
         <Typography variant="overline" tone="muted" weight="black" className="px-2.5">
          {t(navigationItems.settings.messageKey)}
         </Typography>
         {mobileUtilityItemIds.map((itemId) => (
          <NavRow
           key={itemId}
           itemId={itemId}
           active={isActive(pathname, searchParams, itemId)}
           collapsed={false}
           onNavigate={() => setMoreOpen(false)}
          />
         ))}
        </section>
       </div>
      </nav>
     </DialogBody>
    </DialogContent>
   </Dialog>
  </>
 );
}
