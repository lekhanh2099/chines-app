"use client";

import type { ReactNode } from "react";
import { Info } from "lucide-react";

import {
 BasePopover as Popover,
 BasePopoverPopup,
 BasePopoverPositioner,
 BasePopoverTrigger,
} from "@/components/ui/overlays/base-popover";
import { hasCoarsePointer } from "@/hooks/useCoarsePointer";

/**
 * The shared "(i)" of study lists: hover (or tap on touch) previews `children`;
 * pressing it with a mouse or keyboard opens the detail over the list.
 */
export function DetailHint({
 label,
 open,
 onOpenChange,
 icon = <Info />,
 onOpenDetail,
 children,
}: {
 label: string;
 /** Defaults to the "(i)" glyph. */
 icon?: ReactNode;
 open: boolean;
 onOpenChange: (open: boolean) => void;
 /** Without it, a press shows the preview as a tap does. The hint itself never leaves the page. */
 onOpenDetail?: () => void;
 children: ReactNode;
}) {
 return (
  <Popover.Root
   open={open}
   onOpenChange={(nextOpen, details) => {
    if (onOpenDetail && details.reason === "trigger-press" && !hasCoarsePointer()) onOpenDetail();
    else onOpenChange(nextOpen);
   }}
  >
   <BasePopoverTrigger
    appearance="hint"
    openOnHover
    delay={150}
    closeDelay={120}
    aria-label={label}
   >
    {icon}
   </BasePopoverTrigger>
   <Popover.Portal>
    <BasePopoverPositioner side="bottom" align="start" sideOffset={6} collisionPadding={12}>
     <BasePopoverPopup variant="lookup">
      <div className="grid gap-3 p-3" data-no-inspector="true">
       {children}
      </div>
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </Popover.Portal>
  </Popover.Root>
 );
}
