"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft } from "lucide-react";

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
 renderDockItem,
 children,
}: {
 isCollapsed: boolean;
 toggleSidebar: () => void;
 renderDockItem: (itemId: NavigationItemId) => ReactNode;
 children: ReactNode;
}) {
 const t = useTranslations("Shell");
 const dockGroupClass =
  "tactile:flex tactile:shrink-0 tactile:flex-col tactile:items-center tactile:gap-1 tactile:rounded-xl tactile:border tactile:border-transparent tactile:bg-inverse-surface tactile:py-2 tactile:shadow-tactile-dock";
 const toggleLabel = t(isCollapsed ? "navigation.expandContext" : "navigation.collapseContext");

 return (
  <aside
   className={cn(
    "nova-shell-sidebar sticky top-0 hidden h-full min-h-0 shrink-0 flex-col gap-2 overflow-hidden lg:flex",
    isCollapsed ? "tactile:w-14" : "tactile:w-56",
   )}
  >
   <div
    className={cn(
     "flex min-h-0 flex-1 flex-col",
     isCollapsed ? "w-14 overflow-y-auto pr-1 pl-2.5 scrollbar-soft" : "w-56 px-2.5",
    )}
   >
    {isCollapsed ? (
     <nav
      aria-label={t("navigation.aria.dock")}
      className={cn(
       dockGroupClass,
       "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200",
      )}
     >
      {dockItems.map(renderDockItem)}
     </nav>
    ) : (
     <nav
      id="app-context-sidebar"
      aria-label={t("navigation.aria.main")}
      className={cn(
       "min-h-0 flex-1 overflow-y-auto px-1.5 py-2.5 scrollbar-soft motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200",
       "tactile:[&>div>section+section]:border-t tactile:[&>div>section+section]:border-border-subtle tactile:[&>div>section+section]:py-2",
       "tactile:[&_[id=sidebar-section-learning-reference]]:border-t tactile:[&_[id=sidebar-section-learning-reference]]:border-border-subtle tactile:[&_div.border-l]:border-border-default",
      )}
     >
      {children}
     </nav>
    )}
   </div>
   <div className={isCollapsed ? "w-14 shrink-0 pr-1 pl-2.5" : "w-56 shrink-0 px-2.5"}>
    <div
     className={
      isCollapsed
       ? dockGroupClass
       : "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 border-t border-border-subtle px-1.5 py-2"
     }
    >
     {renderDockItem("settings")}
     <Tooltip>
      <TooltipTrigger asChild>
       <Button
        variant={isCollapsed ? "railDock" : "ghost"}
        size="icon-sm"
        data-sidebar-toggle
        aria-expanded={!isCollapsed}
        aria-controls={isCollapsed ? undefined : "app-context-sidebar"}
        aria-label={toggleLabel}
        onClick={toggleSidebar}
       >
        <ChevronLeft aria-hidden="true" className={isCollapsed ? "rotate-180" : undefined} />
       </Button>
      </TooltipTrigger>
      <TooltipContent side={isCollapsed ? "right" : "top"}>{toggleLabel}</TooltipContent>
     </Tooltip>
    </div>
   </div>
  </aside>
 );
}
