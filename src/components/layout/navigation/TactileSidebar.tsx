"use client";

import { useRef, type MouseEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { AppLogoMark } from "@/components/layout/navigation/AppLogoMark";
import type { NavigationItemId } from "@/components/layout/navigation/navigation-config";
import { PanelToggleButton } from "@/components/layout/workspace/panel-toggle-button";
import { Button } from "@/components/ui/actions/button";
import { focusRingClassName } from "@/components/ui/focus-ring";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlays/tooltip";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const dockItems: readonly NavigationItemId[] = [
 "home",
 "lessons",
 "skillsHub",
 "reader",
 "notes",
 "radicals",
 "inspector",
];

export function TactileSidebar({
 isCollapsed,
 toggleSidebar,
 homePending,
 onHomeClick,
 renderDockItem,
 brand,
 children,
}: {
 isCollapsed: boolean;
 toggleSidebar: () => void;
 homePending: boolean;
 onHomeClick: (event: MouseEvent<HTMLAnchorElement>) => void;
 renderDockItem: (itemId: NavigationItemId) => ReactNode;
 brand: ReactNode;
 children: ReactNode;
}) {
 const t = useTranslations("Shell");
 const dockToggleRef = useRef<HTMLButtonElement>(null);
 const dockGroupClass =
  "tactile:flex tactile:shrink-0 tactile:flex-col tactile:items-center tactile:gap-1 tactile:rounded-xl tactile:border tactile:border-transparent tactile:bg-inverse-surface tactile:py-2 tactile:shadow-tactile-dock";
 const toggleLabel = t(isCollapsed ? "navigation.expandContext" : "navigation.collapseContext");
 const ToggleIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;

 return (
  <aside className="nova-shell-sidebar sticky top-0 hidden h-full min-h-0 shrink-0 lg:flex">
   <nav
    aria-label={t("navigation.aria.dock")}
    className="tactile:flex tactile:w-14 tactile:shrink-0 tactile:flex-col tactile:justify-between tactile:gap-2 tactile:pr-1 tactile:pl-2.5 tactile:[@media(max-height:34rem)]:overflow-y-auto scrollbar-soft"
   >
    <div className={dockGroupClass}>
     <Link
      href="/"
      aria-label="HanziHome"
      className={cn(
       "group/brand flex shrink-0 items-center justify-center rounded-lg",
       focusRingClassName,
       homePending && "pointer-events-none opacity-80",
      )}
      onClick={onHomeClick}
     >
      <AppLogoMark />
     </Link>
     <span
      aria-hidden="true"
      className="tactile:h-px tactile:w-6 tactile:bg-inverse-surface-raised"
     />
     {dockItems.map(renderDockItem)}
    </div>
    <div className={dockGroupClass}>
     <Tooltip>
      <TooltipTrigger asChild>
       <Button
        ref={dockToggleRef}
        variant="railDock"
        size="icon-sm"
        aria-expanded={!isCollapsed}
        aria-controls={isCollapsed ? undefined : "app-context-sidebar"}
        aria-label={toggleLabel}
        onClick={toggleSidebar}
       >
        <ToggleIcon aria-hidden="true" />
       </Button>
      </TooltipTrigger>
      <TooltipContent side="right">{toggleLabel}</TooltipContent>
     </Tooltip>
     {renderDockItem("settings")}
    </div>
   </nav>

   {isCollapsed ? null : (
    <div
     id="app-context-sidebar"
     className="tactile:flex tactile:h-full tactile:min-h-0 tactile:w-56 tactile:flex-col tactile:overflow-hidden tactile:pr-2.5 tactile:pl-1.5"
    >
     <div className="tactile:flex tactile:h-14 tactile:shrink-0 tactile:items-center tactile:justify-between tactile:gap-2 tactile:px-2.5">
      {brand}
      <PanelToggleButton
       open
       onOpenChange={() => {
        toggleSidebar();
        dockToggleRef.current?.focus();
       }}
       label={t("navigation.sidebarLabel")}
       size="md"
       quiet
      />
     </div>
     <nav
      aria-label={t("navigation.aria.main")}
      className={cn(
       "min-h-0 flex-1 overflow-y-auto px-1.5 pb-2.5 scrollbar-soft",
       "tactile:[&>div>section+section]:border-t tactile:[&>div>section+section]:border-border-subtle tactile:[&>div>section+section]:py-2",
       "tactile:[&_[id=sidebar-section-learning-reference]]:border-t tactile:[&_[id=sidebar-section-learning-reference]]:border-border-subtle tactile:[&_div.border-l]:border-border-default",
      )}
     >
      {children}
     </nav>
    </div>
   )}
  </aside>
 );
}
