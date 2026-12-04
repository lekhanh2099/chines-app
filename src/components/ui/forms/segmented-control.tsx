import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/actions/button";
import { cn } from "@/lib/utils";

export type SegmentedControlItem<T extends string = string> = {
 key: T;
 label: string;
 compactLabel?: string;
 icon?: LucideIcon;
 suffix?: ReactNode;
 disabled?: boolean;
};

export type SegmentedControlGroup<T extends string = string> = {
 key: string;
 items: SegmentedControlItem<T>[];
};

type SegmentedControlDensity = "toolbar" | "touch";
type SegmentedControlLayout = "scroll" | "wrap";

function getSegmentedControlGroups<T extends string>({
 items = [],
 groups,
}: {
 items?: SegmentedControlItem<T>[];
 groups?: SegmentedControlGroup<T>[];
}) {
 if (groups && groups.length > 0) return groups;

 return [
  {
   key: "default",
   items,
  },
 ];
}

export function SegmentedControl<T extends string>({
 value,
 items,
 groups,
 onChange,
 className,
 itemClassName,
 density = "toolbar",
 layout = "scroll",
 iconOnlyOnMobile = false,
 unframed = false,
 "aria-label": ariaLabel,
}: {
 value: T;
 items?: SegmentedControlItem<T>[];
 groups?: SegmentedControlGroup<T>[];
 onChange: (key: T) => void;
 className?: string;
 itemClassName?: string;
 density?: SegmentedControlDensity;
 layout?: SegmentedControlLayout;
 iconOnlyOnMobile?: boolean;
 unframed?: boolean;
 "aria-label"?: string;
}) {
 const resolvedGroups = getSegmentedControlGroups({ items, groups });
 const wraps = layout === "wrap";

 return (
  <div
   role="group"
   aria-label={ariaLabel}
   className={cn(
    "no-scrollbar flex w-full max-w-full min-w-0 items-center gap-1",
    wraps ? "flex-wrap overflow-visible" : "overflow-x-auto overflow-y-hidden overscroll-x-contain",
    !unframed &&
     "rounded-lg border border-border-subtle bg-surface-muted/80 p-0.5 tactile:border-transparent tactile:shadow-tactile-inset",
    className,
   )}
  >
   {resolvedGroups.map((group, groupIndex) => (
    <div
     key={group.key}
     className={cn("flex items-center gap-1", wraps ? "min-w-0 flex-wrap" : "shrink-0")}
    >
     {groupIndex > 0 ? (
      <span aria-hidden="true" className="h-6 w-px shrink-0 rounded-full bg-border-subtle" />
     ) : null}

     <div className={cn("flex items-center gap-1", wraps && "min-w-0 flex-wrap")}>
      {group.items.map((item) => {
       const Icon = item.icon;
       const active = value === item.key;

       return (
        <Button
         key={item.key}
         type="button"
         size={density === "touch" ? "touch" : "toolbar"}
         variant={active ? "segmentedActive" : "navigation"}
         disabled={item.disabled}
         aria-pressed={active}
         onClick={() => onChange(item.key)}
         className={cn("shrink-0", itemClassName)}
        >
         {Icon ? <Icon data-icon="inline-start" /> : null}
         {Icon && iconOnlyOnMobile ? (
          <span className="sr-only sm:not-sr-only">{item.label}</span>
         ) : item.compactLabel ? (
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
      })}
     </div>
    </div>
   ))}
  </div>
 );
}
