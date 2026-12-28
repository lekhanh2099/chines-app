"use client";

import type { ComponentProps, ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/overlays/dialog";
import { useCloseRequest } from "@/hooks/useCloseRequest";
import { useSheetDrag } from "@/hooks/useSheetDrag";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Details of one item over the list it comes from: at the right edge, or from the bottom edge on
 * phones. Its content is one `DetailSheetPane`, or several that cover each other.
 */
export function DetailSheet({
 open,
 onOpenChange,
 onBack,
 title,
 start,
 position,
 end,
 children,
}: {
 open: boolean;
 onOpenChange: (open: boolean) => void;
 /** One step back inside the sheet, for the back button of an Android phone. Closes by default. */
 onBack?: () => void;
 /** Names the sheet for screen readers; the content shows its own heading. */
 title: string;
 /** The way back or to the previous item. */
 start: ReactNode;
 /** Where the item stands in the list. */
 position: string;
 /** The way to the next item. */
 end: ReactNode;
 children: ReactNode;
}) {
 const common = useTranslations("Common.actions");
 const { contentRef, dragHandlers } = useSheetDrag(() => onOpenChange(false));
 useCloseRequest(open, () => {
  if (onBack) onBack();
  else onOpenChange(false);
 });

 return (
  <Dialog open={open} onOpenChange={onOpenChange}>
   <DialogContent
    ref={contentRef}
    placement="sideSheet"
    showCloseButton={false}
    aria-describedby={undefined}
   >
    <DialogTitle className="sr-only">{title}</DialogTitle>
    <div
     aria-hidden="true"
     className="flex shrink-0 touch-none justify-center pt-2 pb-3 md:hidden"
     {...dragHandlers}
    >
     <div className="h-1 w-10 rounded-full bg-border-strong" />
    </div>
    <div className="flex shrink-0 items-center gap-1 border-b border-border-subtle px-2 pb-2 md:px-3 md:py-2">
     <div className="flex min-w-0 flex-1 justify-start">{start}</div>
     <Typography
      as="p"
      variant="bodySmall"
      tone="muted"
      aria-live="polite"
      className="shrink-0 tabular-nums"
     >
      {position}
     </Typography>
     <div className="flex min-w-0 flex-1 justify-end">{end}</div>
     <DialogClose asChild>
      <Button type="button" variant="ghost" size="icon" aria-label={common("close")}>
       <X />
      </Button>
     </DialogClose>
    </div>
    <div className="relative min-h-0 flex-1">{children}</div>
   </DialogContent>
  </Dialog>
 );
}

/** Scrolls one item. Give it the item as `key`, so that every item starts from its top. */
export function DetailSheetPane({
 isCovered = false,
 footer,
 children,
}: {
 /** Another pane is on show; this one keeps its scroll position for the way back. */
 isCovered?: boolean;
 /** Actions that stay in view below the item, such as those of a form. */
 footer?: ReactNode;
 children: ReactNode;
}) {
 return (
  <div className={cn("absolute inset-0 flex flex-col", isCovered && "invisible")}>
   <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 scrollbar-soft md:p-6">
    {children}
   </div>
   {footer ? (
    <div className="shrink-0 border-t border-border-subtle px-4 py-2.5 md:px-6">{footer}</div>
   ) : null}
  </div>
 );
}

/** Moves to the item before or after the one on show, named by `children`. */
export function DetailSheetNeighbour({
 label,
 isNext,
 onSelect,
 children,
}: {
 label: string;
 isNext: boolean;
 onSelect: () => void;
 children?: ReactNode;
}) {
 return (
  <Button
   type="button"
   variant="ghost"
   size={children ? "touch" : "icon"}
   className="min-w-0"
   aria-label={label}
   onClick={onSelect}
  >
   {isNext ? null : <ChevronLeft data-icon="inline-start" />}
   {children}
   {isNext ? <ChevronRight data-icon="inline-end" /> : null}
  </Button>
 );
}

/**
 * A link to an item that opens over the current page where `onOpen` is given. The address stays
 * real, so opening it in a new tab works either way.
 */
export function DetailSheetLink({
 onOpen,
 ...props
}: Omit<ComponentProps<typeof Link>, "prefetch" | "onClick"> & { onOpen?: () => void }) {
 return (
  <Link
   {...props}
   prefetch={false}
   aria-haspopup={onOpen ? "dialog" : undefined}
   onClick={(event) => {
    if (!onOpen) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpen();
   }}
  />
 );
}
