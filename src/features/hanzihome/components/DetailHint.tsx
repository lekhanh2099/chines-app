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
import { useRouter } from "@/i18n/navigation";

/**
 * The shared "(i)" of study lists: hover (or tap on touch) previews `children`;
 * pressing it with a mouse or keyboard opens the detail.
 */
export function DetailHint({
 href,
 label,
 open,
 onOpenChange,
 icon = <Info />,
 onOpenDetail,
 children,
}: {
 href: string;
 label: string;
 /** Defaults to the "(i)" glyph. */
 icon?: ReactNode;
 open: boolean;
 onOpenChange: (open: boolean) => void;
 /** Shows the detail over the current page instead of going to `href`. */
 onOpenDetail?: () => void;
 children: ReactNode;
}) {
 const router = useRouter();

 return (
  <Popover.Root
   open={open}
   onOpenChange={(nextOpen, details) => {
    if (details.reason === "trigger-press" && !hasCoarsePointer()) {
     if (onOpenDetail) onOpenDetail();
     else router.push(href);
     return;
    }
    onOpenChange(nextOpen);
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
