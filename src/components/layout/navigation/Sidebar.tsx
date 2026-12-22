"use client";

import { Fragment, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSelector } from "@tanstack/react-store";
import { ChevronRight, LayoutGrid } from "lucide-react";

import { BrandWordmark } from "@/components/layout/navigation/BrandWordmark";
import { SidebarSettingsMenu } from "@/components/layout/navigation/SidebarSettingsMenu";
import { TactileSidebar } from "@/components/layout/navigation/TactileSidebar";
import {
 filterNavigationGroupsForContentCapability,
 mobileNavigationItemIds,
 navigationItems,
 type NavigationGroupConfig,
 type NavigationItemConfig,
 type NavigationItemId,
} from "@/components/layout/navigation/navigation-config";
import {
 groupHasActiveRoute,
 isActive,
 shouldBlockActiveNavigation,
} from "@/components/layout/navigation/sidebar-route-matching";
import { SidePanelMiniDivider } from "@/components/layout/workspace/side-panel";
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
import { Typography } from "@/components/ui/display/typography";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { appShellStore } from "@/stores/shell/app-shell-store";
import { globalSearchStore } from "@/stores/search/global-search-store";
import { readingFocusStore, selectReadingFocusActive } from "@/stores/shell/reading-focus-store";
import { navigationPendingStore } from "@/stores/shell/navigation-pending-store";
import { sidebarStore } from "@/stores/shell/sidebar-store";

type NavigationGroup = NavigationGroupConfig;

export { shouldBlockActiveNavigation };

function NavRow({
 itemId,
 active,
 collapsed,
 nested = false,
}: {
 itemId: NavigationItemId;
 active: boolean;
 collapsed: boolean;
 nested?: boolean;
}) {
 const t = useTranslations("Shell");
 const item = navigationItems[itemId];
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const Icon = item.icon;
 const label = t(item.messageKey);
 const pendingHref = useSelector(navigationPendingStore, (state) => state.pendingHref);
 const isPendingThisItem = pendingHref === item.href;

 const row = (
  <Button
   variant="tactileNav"
   size={collapsed ? "icon-sm" : nested ? "compact" : "toolbar"}
   align={collapsed ? "center" : "between"}
   wrap="nowrap"
   asChild
   aria-current={active ? "page" : undefined}
   data-active={collapsed && active ? true : undefined}
   aria-busy={isPendingThisItem ? "true" : undefined}
   aria-label={label}
   title={collapsed ? undefined : label}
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
       active: collapsed ? isActive(pathname, searchParams, itemId) : active,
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
    <div className={cn("flex min-w-0 items-center", nested ? "gap-2" : "gap-2.5")}>
     <Icon
      className={cn(
       "shrink-0",
       nested ? "size-3.5" : "size-4",
       active ? "text-primary" : collapsed ? undefined : "text-foreground-muted",
      )}
     />
     {!collapsed ? <span className="truncate">{label}</span> : null}
    </div>
   </Link>
  </Button>
 );

 if (!collapsed) return row;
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

function CollapsedSectionMenu({
 label,
 icon: Icon,
 sections,
 active,
 pathname,
 searchParams,
}: {
 label: string;
 icon: NavigationItemConfig["icon"];
 sections: NavigationGroup["sections"];
 active: boolean;
 pathname: string;
 searchParams: URLSearchParams;
}) {
 const t = useTranslations("Shell");
 const pendingHref = useSelector(navigationPendingStore, (state) => state.pendingHref);
 const triggerButton = (
  <Button
   type="button"
   variant="tactileNav"
   size="icon-sm"
   align="center"
   data-active={active || undefined}
   aria-label={label}
  >
   <Icon data-icon="inline-start" className={active ? "text-primary" : undefined} />
  </Button>
 );

 return (
  <DropdownMenu>
   <Tooltip>
    <TooltipTrigger asChild>
     <DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
    </TooltipTrigger>
    <TooltipContent side="right">{label}</TooltipContent>
   </Tooltip>
   <DropdownMenuContent side="right" align="start" width="md">
    <DropdownMenuLabel>{label}</DropdownMenuLabel>
    {sections.map((section, sectionIndex) => (
     <Fragment key={section.id}>
      {sectionIndex > 0 ? <DropdownMenuSeparator /> : null}
      {sections.length > 1 && (section.collapsible || section.labelled) ? (
       <DropdownMenuLabel>{t(section.messageKey)}</DropdownMenuLabel>
      ) : null}
      {section.itemIds.map((itemId) => {
       const item = navigationItems[itemId];
       const ItemIcon = item.icon;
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
          <ItemIcon aria-hidden="true" />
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

function CollapsedNavigation({
 groups,
 pathname,
 searchParams,
}: {
 groups: readonly NavigationGroup[];
 pathname: string;
 searchParams: URLSearchParams;
}) {
 const t = useTranslations("Shell");
 const divider = <SidePanelMiniDivider />;

 return (
  <>
   {groups.map((group, groupIndex) => {
    if (group.id !== "learning") {
     return (
      <Fragment key={group.id}>
       {groupIndex > 0 ? divider : null}
       <CollapsedSectionMenu
        label={t(group.messageKey)}
        icon={group.icon}
        sections={group.sections}
        active={groupHasActiveRoute(group, pathname, searchParams)}
        pathname={pathname}
        searchParams={searchParams}
       />
      </Fragment>
     );
    }

    const firstFolded = group.sections.find((section) => section.collapsible);
    return (
     <Fragment key={group.id}>
      {groupIndex > 0 ? divider : null}
      {group.sections.map((section, sectionIndex) => (
       <Fragment key={section.id}>
        {section === firstFolded || (section.labelled && sectionIndex > 0) ? divider : null}
        {section.collapsible ? (
         <CollapsedSectionMenu
          label={t(section.messageKey)}
          icon={section.icon}
          sections={[section]}
          active={section.itemIds.some((id) => isActive(pathname, searchParams, id))}
          pathname={pathname}
          searchParams={searchParams}
         />
        ) : (
         section.itemIds.map((itemId) => (
          <NavRow
           key={itemId}
           itemId={itemId}
           active={isActive(pathname, searchParams, itemId)}
           collapsed
          />
         ))
        )}
       </Fragment>
      ))}
     </Fragment>
    );
   })}
  </>
 );
}

export function Sidebar({ canManageContent }: { canManageContent: boolean }) {
 const t = useTranslations("Shell");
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

 return (
  <TactileSidebar
   isCollapsed={isCollapsed}
   toggleSidebar={toggleSidebar}
   onOpenSearch={globalSearchStore.actions.openSearch}
   brand={brand}
   settingsTrigger={
    <SidebarSettingsMenu collapsed={isCollapsed} active={pathname === "/settings"} />
   }
   dockNavigation={
    <CollapsedNavigation
     groups={visibleNavigationGroups}
     pathname={pathname}
     searchParams={searchParams}
    />
   }
  >
   {expandedNavigation}
  </TactileSidebar>
 );
}

export function MobileBottomNavigation() {
 const t = useTranslations("Shell");
 const pendingHref = useSelector(navigationPendingStore, (state) => state.pendingHref);
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const isReadingFocused = useSelector(readingFocusStore, selectReadingFocusActive);
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const lessonsActive =
  isActive(pathname, searchParams, "lessons") || navigationItems.lessons.aliases.includes(pathname);
 const primaryRouteActive = mobileNavigationItemIds.some((itemId) =>
  itemId === "lessons" ? lessonsActive : isActive(pathname, searchParams, itemId),
 );
 const isMorePage = pathname === "/more";
 const moreSectionActive = !primaryRouteActive;
 const isPendingMore = pendingHref === "/more";

 if (isContentFullscreen || isReadingFocused) return null;

 return (
  <nav
   aria-label={t("navigation.aria.quick")}
   className="nova-shell-header z-40 h-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] shrink-0 border-t border-border-subtle px-2 pb-[env(safe-area-inset-bottom)] lg:hidden"
  >
   <div className="mx-auto grid h-full w-full max-w-md grid-cols-5 items-center gap-0.5">
    {mobileNavigationItemIds.map((itemId) => {
     const item = navigationItems[itemId];
     const Icon = item.icon;
     const active = itemId === "lessons" ? lessonsActive : isActive(pathname, searchParams, itemId);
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
     variant="navigationRail"
     size="icon"
     asChild
     aria-current={isMorePage ? "page" : undefined}
     data-active={!isMorePage && moreSectionActive ? true : undefined}
     aria-busy={isPendingMore ? "true" : undefined}
     aria-label={t("navigation.more")}
     title={t("navigation.more")}
     className={cn("w-full min-w-0", isPendingMore && "pointer-events-none opacity-80")}
    >
     <Link
      href="/more"
      onClick={(event) => {
       if (isMorePage || isPendingMore) {
        event.preventDefault();
        return;
       }
       navigationPendingStore.actions.startNavigation("/more");
      }}
     >
      <span className="flex min-w-0 flex-col items-center gap-0.5">
       <LayoutGrid />
       <Typography as="span" variant="caption" tone="inherit" scale="micro" clamp="one">
        {t("navigation.more")}
       </Typography>
      </span>
     </Link>
    </Button>
   </div>
  </nav>
 );
}
