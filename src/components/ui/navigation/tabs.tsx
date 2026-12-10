"use client";

import * as React from "react";

import { Button } from "@/components/ui/actions/button";
import {
 BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import type {
 SegmentedControlGroup,
 SegmentedControlItem,
} from "@/components/ui/forms/segmented-control";
import { cn } from "@/lib/utils";

const tabListLayouts = {
 scroll: "no-scrollbar overflow-x-auto overflow-y-hidden overscroll-x-contain",
 wrap: "flex-wrap",
 fill: "",
};

type TabsContextValue = {
 baseId: string;
 value: string;
 itemKeys: string[];
};

const TabsContext = React.createContext<TabsContextValue>({
 baseId: "tabs",
 value: "",
 itemKeys: [],
});

function resolveTabGroups<T extends string>({
 items = [],
 groups,
}: {
 items?: SegmentedControlItem<T>[];
 groups?: SegmentedControlGroup<T>[];
}) {
 if (groups && groups.length > 0) return groups;
 return [{ key: "default", items }];
}

export function Tabs<T extends string>({
 value,
 items,
 groups,
 onValueChange,
 children,
 className,
 listClassName,
 underline = true,
 layout = "scroll",
 actions,
 overflow,
 itemMenu,
 "aria-label": ariaLabel,
}: {
 value: T;
 items?: SegmentedControlItem<T>[];
 groups?: SegmentedControlGroup<T>[];
 onValueChange: (value: T) => void;
 children?: React.ReactNode;
 className?: string;
 listClassName?: string;
 underline?: boolean;
 layout?: keyof typeof tabListLayouts;
 actions?: React.ReactNode;
 overflow?: React.ReactNode;
 /**
  * Optional quick-jump content per tab, shown while the pointer hovers the tab
  * (e.g. the sections inside it). Clicking the tab still just selects it.
  */
 itemMenu?: (key: T) => React.ReactNode;
 "aria-label"?: string;
}) {
 const generatedId = React.useId();
 const baseId = `tabs-${generatedId.replaceAll(":", "")}`;
 const resolvedGroups = resolveTabGroups({ items, groups });
 const flatItems = resolvedGroups.flatMap((group) => group.items);
 const itemKeys = flatItems.map((item) => item.key);

 const moveFocus = (currentIndex: number, direction: number) => {
  if (flatItems.length === 0) return;

  for (let offset = 1; offset <= flatItems.length; offset += 1) {
   const nextIndex = (currentIndex + direction * offset + flatItems.length) % flatItems.length;
   const nextItem = flatItems[nextIndex];
   if (!nextItem || nextItem.disabled) continue;

   onValueChange(nextItem.key);
   document.getElementById(`${baseId}-tab-${nextIndex}`)?.focus();
   return;
  }
 };

 const tabList = (
  <div
   role="tablist"
   aria-label={ariaLabel}
   aria-orientation="horizontal"
   className={cn("flex w-full min-w-0 flex-1 items-center gap-1", tabListLayouts[layout])}
  >
   {resolvedGroups.map((group, groupIndex) => (
    <React.Fragment key={group.key}>
     {groupIndex > 0 ? (
      <span aria-hidden="true" className="h-6 w-px shrink-0 bg-border-subtle" />
     ) : null}
     {group.items.map((item) => {
      const flatIndex = flatItems.findIndex((candidate) => candidate.key === item.key);
      const Icon = item.icon;
      const selected = value === item.key;
      const tab = (
       <Button
        key={item.key}
        id={`${baseId}-tab-${flatIndex}`}
        type="button"
        role="tab"
        aria-selected={selected}
        aria-controls={`${baseId}-panel-${flatIndex}`}
        tabIndex={selected ? 0 : -1}
        size={underline ? "tabRail" : "toolbar"}
        variant={underline ? "tabUnderline" : selected ? "segmentedActive" : "navigation"}
        disabled={item.disabled}
        className={layout === "fill" ? "min-w-0 flex-1" : undefined}
        onClick={() => onValueChange(item.key)}
        onKeyDown={(event) => {
         if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          moveFocus(flatIndex, event.key === "ArrowRight" ? 1 : -1);
         } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          const index =
           event.key === "Home"
            ? flatItems.findIndex((candidate) => !candidate.disabled)
            : flatItems.findLastIndex((candidate) => !candidate.disabled);
          const target = flatItems[index];
          if (target) {
           onValueChange(target.key);
           document.getElementById(`${baseId}-tab-${index}`)?.focus();
          }
         }
        }}
       >
        {Icon ? <Icon data-icon="inline-start" /> : null}
        {item.compactLabel ? (
         <>
          <span className="sm:hidden">{item.compactLabel}</span>
          <span className="hidden sm:inline">{item.label}</span>
         </>
        ) : (
         item.label
        )}
        {item.suffix}
       </Button>
      );
      const menu = itemMenu?.(item.key);
      return menu ? <TabWithHoverMenu key={item.key} tab={tab} menu={menu} /> : tab;
     })}
    </React.Fragment>
   ))}
  </div>
 );

 return (
  <TabsContext.Provider value={{ baseId, value, itemKeys }}>
   <div className={cn("min-w-0", className)}>
    {flatItems.length > 0 ? (
     <div
      className={cn(
       "flex w-full max-w-full min-w-0 items-center justify-between gap-2",
       underline
        ? "min-h-10 border-b border-border-subtle [@media(pointer:coarse)]:min-h-11"
        : "rounded-lg border border-border-subtle bg-surface-muted/80 p-0.5",
       listClassName,
      )}
     >
      {tabList}
      {overflow}
      {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
     </div>
    ) : null}
    {children}
   </div>
  </TabsContext.Provider>
 );
}

export function TabsContent({
 children,
 value,
 active,
 className,
}: {
 children: React.ReactNode;
 value?: string;
 active?: boolean;
 className?: string;
}) {
 const context = React.useContext(TabsContext);
 if (context.itemKeys.length === 0) {
  return <div className={className}>{children}</div>;
 }

 const panelValue = value ?? context.value;
 const isActive = value === undefined ? active === true : context.value === value;
 if (!isActive) return null;

 const index = context.itemKeys.indexOf(panelValue);
 if (index < 0) return null;

 return (
  <div
   id={`${context.baseId}-panel-${index}`}
   role="tabpanel"
   aria-labelledby={`${context.baseId}-tab-${index}`}
   tabIndex={0}
   className={cn("outline-none", className)}
  >
   {children}
  </div>
 );
}

/** A tab that opens its quick-jump menu on hover (not on click, which selects the tab). */
function TabWithHoverMenu({ tab, menu }: { tab: React.ReactElement; menu: React.ReactNode }) {
 const [open, setOpen] = React.useState(false);

 return (
  <BasePopover.Root
   open={open}
   onOpenChange={(next, details) => {
    if (details.reason === "trigger-press") return;
    setOpen(next);
   }}
  >
   <BasePopover.Trigger openOnHover delay={200} closeDelay={150} render={tab} />
   <BasePopover.Portal>
    <BasePopoverPositioner side="bottom" align="start" sideOffset={6} collisionPadding={8}>
     <BasePopoverPopup variant="menu" onClick={() => setOpen(false)}>
      {menu}
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </BasePopover.Portal>
  </BasePopover.Root>
 );
}
