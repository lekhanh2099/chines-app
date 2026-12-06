"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";

import type { NavigationItemId } from "@/components/layout/navigation/navigation-config";
import { Button } from "@/components/ui/actions/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlays/tooltip";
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
 onOpenSearch,
 brand,
 settingsTrigger,
 renderDockItem,
 children,
}: {
 isCollapsed: boolean;
 toggleSidebar: () => void;
 onOpenSearch: () => void;
 brand: ReactNode;
 settingsTrigger: ReactNode;
 renderDockItem: (itemId: NavigationItemId) => ReactNode;
 children: ReactNode;
}) {
 const t = useTranslations("Shell");
 const dockGroupClass =
  "tactile:flex tactile:shrink-0 tactile:flex-col tactile:items-center tactile:gap-1 tactile:rounded-xl tactile:border tactile:border-transparent tactile:bg-inverse-surface tactile:py-2 tactile:shadow-tactile-dock";
 const toggleLabel = t(isCollapsed ? "navigation.expandContext" : "navigation.collapseContext");
 const searchLabel = t("header.search");
 const openSearchLabel = t("header.openSearch");

 return (
  <aside
   className={cn(
    "nova-shell-sidebar sticky top-0 hidden h-full min-h-0 shrink-0 flex-col overflow-hidden lg:flex",
    isCollapsed ? "gap-2 tactile:w-14" : "tactile:w-60",
   )}
  >
   {isCollapsed ? (
    <div className="flex min-h-0 w-14 flex-1 flex-col overflow-y-auto pr-1 pl-2.5 scrollbar-soft">
     <div
      className={cn(
       dockGroupClass,
       "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200",
      )}
     >
      <Tooltip>
       <TooltipTrigger asChild>
        <Button
         variant="railDock"
         size="icon-round"
         data-sidebar-toggle
         aria-expanded={false}
         aria-label={toggleLabel}
         onClick={toggleSidebar}
        >
         <PanelLeftOpen aria-hidden="true" />
        </Button>
       </TooltipTrigger>
       <TooltipContent side="right">{toggleLabel}</TooltipContent>
      </Tooltip>
      <Tooltip>
       <TooltipTrigger asChild>
        <Button
         variant="railDock"
         size="icon-round"
         aria-label={openSearchLabel}
         onClick={onOpenSearch}
        >
         <Search aria-hidden="true" />
        </Button>
       </TooltipTrigger>
       <TooltipContent side="right">{searchLabel}</TooltipContent>
      </Tooltip>
      <span
       aria-hidden="true"
       className="tactile:h-px tactile:w-6 tactile:bg-inverse-surface-raised"
      />
      <nav aria-label={t("navigation.aria.dock")} className="flex flex-col items-center gap-1">
       {dockItems.map(renderDockItem)}
      </nav>
     </div>
    </div>
   ) : (
    <>
     <div className="flex h-14 w-60 shrink-0 items-center justify-between gap-2 px-3">
      {brand}
      <div className="flex shrink-0 items-center gap-0.5">
       <Tooltip>
        <TooltipTrigger asChild>
         <Button
          variant="navigationRail"
          size="icon-round"
          aria-label={openSearchLabel}
          onClick={onOpenSearch}
         >
          <Search aria-hidden="true" />
         </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{searchLabel}</TooltipContent>
       </Tooltip>
       <Tooltip>
        <TooltipTrigger asChild>
         <Button
          variant="navigationRail"
          size="icon-round"
          data-sidebar-toggle
          aria-expanded
          aria-controls="app-context-sidebar"
          aria-label={toggleLabel}
          onClick={toggleSidebar}
         >
          <PanelLeftClose aria-hidden="true" />
         </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{toggleLabel}</TooltipContent>
       </Tooltip>
      </div>
     </div>
     <div className="flex min-h-0 w-60 flex-1 flex-col px-2.5">
      <nav
       id="app-context-sidebar"
       aria-label={t("navigation.aria.main")}
       className={cn(
        "min-h-0 flex-1 overflow-y-auto px-1.5 pt-1 pb-2.5 scrollbar-soft motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200",
        "tactile:[&>div>section+section]:border-t tactile:[&>div>section+section]:border-border-subtle tactile:[&>div>section+section]:py-2",
        "tactile:[&_[id=sidebar-section-learning-reference]]:border-t tactile:[&_[id=sidebar-section-learning-reference]]:border-border-subtle tactile:[&_div.border-l]:border-border-default",
       )}
      >
       {children}
      </nav>
     </div>
    </>
   )}
   <div className={isCollapsed ? "w-14 shrink-0 pr-1 pl-2.5" : "w-60 shrink-0 px-2.5"}>
    <div className={isCollapsed ? dockGroupClass : "border-t border-border-subtle px-1.5 py-2"}>
     {settingsTrigger}
    </div>
   </div>
  </aside>
 );
}
