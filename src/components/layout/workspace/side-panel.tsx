"use client";

import {
 useEffect,
 useRef,
 type ComponentProps,
 type PointerEvent as ReactPointerEvent,
 type ReactNode,
} from "react";
import { useSelector } from "@tanstack/react-store";
import {
 ChevronDown,
 PanelLeftClose,
 PanelLeftOpen,
 PanelRightClose,
 PanelRightOpen,
 X,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/overlays/dialog";
import {
 Tooltip,
 TooltipContent,
 TooltipProvider,
 TooltipTrigger,
} from "@/components/ui/overlays/tooltip";
import { useCloseRequest } from "@/hooks/useCloseRequest";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { sidePanelStore } from "@/stores/shell/side-panel-store";

/** Dragging the sheet header further than this many pixels closes the sheet. */
const SHEET_CLOSE_DISTANCE = 80;

/** Reads and changes one panel's remembered size. */
export function useSidePanelSize(panelId: string) {
 const isMini = useSelector(sidePanelStore, (state) => state.mini[panelId] === true);
 const { hydrate, setMini } = sidePanelStore.actions;

 useEffect(() => {
  hydrate();
 }, [hydrate]);

 return { isMini, setIsMini: (mini: boolean) => setMini(panelId, mini) };
}

/** The scrolling part. Brings the selected row into view when the selection or size changes. */
function SidePanelBody({
 activeKey,
 isMini = false,
 ownsScroll,
 className,
 children,
}: {
 activeKey?: string;
 isMini?: boolean;
 ownsScroll: boolean;
 className?: string;
 children: ReactNode;
}) {
 const bodyRef = useRef<HTMLDivElement>(null);

 useEffect(() => {
  const body = bodyRef.current;
  const row = body?.querySelector<HTMLElement>("[data-active=true]");
  if (!body || !row) return;
  const bodyRect = body.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  if (rowRect.top >= bodyRect.top && rowRect.bottom <= bodyRect.bottom) return;
  body.scrollTop += rowRect.top - bodyRect.top - (body.clientHeight - rowRect.height) / 2;
 }, [activeKey, isMini]);

 return (
  <div
   ref={bodyRef}
   className={cn(
    "min-h-0 flex-1",
    ownsScroll ? "overflow-x-hidden overflow-y-auto" : "flex flex-col",
    // At mini size a scrollbar would push the icons off centre.
    ownsScroll && (isMini ? "no-scrollbar" : "scrollbar-soft"),
    className,
   )}
  >
   {children}
  </div>
 );
}

type SidePanelFrameProps = {
 label: string;
 count?: ReactNode;
 /** Names the button of a panel that is closed instead of made small. */
 closeLabel?: string;
 isMini: boolean;
 onMiniChange: (mini: boolean) => void;
 /** The mini size: `SidePanelMiniItem`s, grouped with `SidePanelMiniDivider`. */
 mini: ReactNode;
 /** Stays above the scrolling rows: selects and search. */
 toolbar?: ReactNode;
 footer?: ReactNode;
 miniFooter?: ReactNode;
 /** Scrolls to the selected row whenever this changes. */
 activeKey?: string;
 /** False when the content brings its own scrolling list. */
 ownsScroll?: boolean;
 /** The panel sits after the content instead of before it. */
 atEnd?: boolean;
 /**
  * Stays in view while the page scrolls; otherwise it fills its parent's height.
  * A page with its own bars above sets `--side-panel-top` (where the panel sticks) and
  * `--side-panel-inset` (the screen height those bars take) on a parent.
  */
 sticky?: boolean;
 /** Sits inside a padded page, so its title and rows start on the page's own left edge. */
 inset?: boolean;
 className?: string;
 children: ReactNode;
};

/**
 * The one in-page side panel: 240px with labelled rows, or 56px with icons or numbers.
 * Use `SidePanel` unless the size is owned elsewhere, as in a resizable layout.
 */
export function SidePanelFrame({
 label,
 count,
 closeLabel,
 isMini,
 onMiniChange,
 mini,
 toolbar,
 footer,
 miniFooter,
 activeKey,
 ownsScroll = true,
 atEnd = false,
 sticky = false,
 inset = false,
 className,
 children,
}: SidePanelFrameProps) {
 const t = useTranslations("Shell.sidePanel");
 const toggleLabel = closeLabel ?? t(isMini ? "expand" : "collapse", { label });
 const OpenIcon = atEnd ? PanelRightOpen : PanelLeftOpen;
 const CloseIcon = closeLabel ? X : atEnd ? PanelRightClose : PanelLeftClose;
 const activeFooter = isMini ? miniFooter : footer;

 return (
  <TooltipProvider>
   <aside
    aria-label={label}
    data-slot="side-panel"
    data-mini={isMini}
    className={cn(
     "min-h-0 shrink-0 flex-col border-border-subtle",
     atEnd ? "border-l" : "border-r",
     isMini ? "w-14" : "w-60",
     className,
    )}
   >
    <div
     className={cn(
      "flex min-h-0 flex-1 flex-col",
      sticky &&
       "sticky top-(--side-panel-top,0px) max-h-[calc(100dvh-var(--side-panel-inset,5rem))] flex-none",
     )}
    >
     <div
      className={cn(
       "flex h-12 shrink-0 items-center gap-2",
       isMini ? "justify-center" : inset ? "pr-1.5" : "pr-1.5 pl-5",
      )}
     >
      {isMini ? null : (
       <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <Typography as="h2" variant="label" weight="semibold" clamp="one">
         {label}
        </Typography>
        {count === undefined ? null : <SidePanelCount>{count}</SidePanelCount>}
       </div>
      )}
      <Tooltip>
       <TooltipTrigger asChild>
        <Button
         type="button"
         variant="navigationRail"
         size="icon-toolbar"
         aria-expanded={closeLabel ? undefined : !isMini}
         aria-label={toggleLabel}
         onClick={() => onMiniChange(!isMini)}
        >
         {isMini ? <OpenIcon aria-hidden="true" /> : <CloseIcon aria-hidden="true" />}
        </Button>
       </TooltipTrigger>
       <TooltipContent side={atEnd ? "left" : isMini ? "right" : "bottom"}>
        {toggleLabel}
       </TooltipContent>
      </Tooltip>
     </div>

     {!isMini && toolbar ? (
      <div className={cn("grid shrink-0 gap-2 px-2 pb-2", inset && "pl-0")}>{toolbar}</div>
     ) : null}

     <SidePanelBody
      activeKey={activeKey}
      isMini={isMini}
      ownsScroll={isMini || ownsScroll}
      className={cn("pb-2", !isMini && "px-2", !isMini && inset && "pl-0")}
     >
      {isMini ? <div className="flex flex-col items-center gap-1">{mini}</div> : children}
     </SidePanelBody>

     {activeFooter ? (
      <div
       className={cn(
        "flex shrink-0 gap-2 border-t border-border-subtle p-2",
        isMini && "flex-col items-center",
        !isMini && inset && "pl-0",
       )}
      >
       {activeFooter}
      </div>
     ) : null}
    </div>
   </aside>
  </TooltipProvider>
 );
}

/** A side panel that remembers its own size under `panelId`. */
export function SidePanel({
 panelId,
 ...props
}: Omit<SidePanelFrameProps, "isMini" | "onMiniChange"> & { panelId: string }) {
 const { isMini, setIsMini } = useSidePanelSize(panelId);
 return <SidePanelFrame {...props} isMini={isMini} onMiniChange={setIsMini} />;
}

export function SidePanelCount({ children }: { children: ReactNode }) {
 return (
  <Typography as="span" variant="caption" tone="muted" className="shrink-0 tabular-nums">
   {children}
  </Typography>
 );
}

/** A labelled group of rows, with an optional action beside its label. */
export function SidePanelGroup({
 label,
 action,
 children,
}: {
 label?: string;
 action?: ReactNode;
 children: ReactNode;
}) {
 return (
  <div
   role="group"
   aria-label={label}
   className="grid min-w-0 content-start gap-0.5 not-first:pt-3"
  >
   {label ? (
    <div className="flex min-h-8 items-center justify-between gap-2 pr-0.5 pl-2.5">
     <Typography as="h3" variant="caption" tone="muted" weight="semibold">
      {label}
     </Typography>
     {action}
    </div>
   ) : null}
   {children}
  </div>
 );
}

type SidePanelRowContentProps = {
 /** An icon, or the item's number in a numbered list. */
 leading?: ReactNode;
 trailing?: ReactNode;
 active?: boolean;
 children: ReactNode;
};

function SidePanelRowContent({ leading, trailing, active, children }: SidePanelRowContentProps) {
 return (
  <>
   {leading === undefined ? null : (
    <span
     className={cn(
      "flex w-5 shrink-0 items-center justify-center text-xs font-semibold tabular-nums [&_svg]:size-4",
      active ? "text-primary" : "text-foreground-muted",
     )}
    >
     {leading}
    </span>
   )}
   <span className="min-w-0 flex-1 truncate text-left in-data-[slot=side-panel-sheet]:line-clamp-2 in-data-[slot=side-panel-sheet]:whitespace-normal">
    {children}
   </span>
   {trailing}
  </>
 );
}

/** 36px in the panel; at least 44px, wrapping to two lines, in the phone sheet. */
const rowClassName =
 "w-full min-w-0 in-data-[slot=side-panel-sheet]:h-auto in-data-[slot=side-panel-sheet]:min-h-11 in-data-[slot=side-panel-sheet]:py-2";

export function SidePanelRow({
 leading,
 trailing,
 active = false,
 className,
 children,
 ...props
}: Omit<ComponentProps<typeof Button>, "variant" | "size" | "align" | "asChild"> &
 SidePanelRowContentProps) {
 return (
  <Button
   type="button"
   variant="tactileNav"
   size="toolbar"
   align="start"
   data-active={active ? true : undefined}
   className={cn(rowClassName, className)}
   {...props}
  >
   <SidePanelRowContent leading={leading} trailing={trailing} active={active}>
    {children}
   </SidePanelRowContent>
  </Button>
 );
}

export function SidePanelLinkRow({
 href,
 leading,
 trailing,
 active = false,
 children,
}: SidePanelRowContentProps & { href: string }) {
 return (
  <Button
   variant="tactileNav"
   size="toolbar"
   align="start"
   data-active={active ? true : undefined}
   className={rowClassName}
   asChild
  >
   <Link href={href} scroll={false} aria-current={active ? "page" : undefined}>
    <SidePanelRowContent leading={leading} trailing={trailing} active={active}>
     {children}
    </SidePanelRowContent>
   </Link>
  </Button>
 );
}

type SidePanelMiniItemProps = {
 label: string;
 active?: boolean;
 /** An icon, or the item's number in a numbered list. */
 children: ReactNode;
};

export function SidePanelMiniItem({
 label,
 active = false,
 tooltipSide = "right",
 children,
 ...props
}: Omit<ComponentProps<typeof Button>, "variant" | "size" | "align" | "asChild"> &
 SidePanelMiniItemProps & {
  /** Towards the content: "left" for a panel at the end. */
  tooltipSide?: ComponentProps<typeof TooltipContent>["side"];
 }) {
 return (
  <Tooltip>
   <TooltipTrigger asChild>
    <Button
     type="button"
     variant="tactileNav"
     size="icon-sm"
     align="center"
     data-active={active ? true : undefined}
     aria-label={label}
     {...props}
    >
     <SidePanelMiniMark active={active}>{children}</SidePanelMiniMark>
    </Button>
   </TooltipTrigger>
   <TooltipContent side={tooltipSide}>{label}</TooltipContent>
  </Tooltip>
 );
}

export function SidePanelMiniLink({
 href,
 label,
 active = false,
 children,
}: SidePanelMiniItemProps & { href: string }) {
 return (
  <Tooltip>
   <TooltipTrigger asChild>
    <Button
     variant="tactileNav"
     size="icon-sm"
     align="center"
     data-active={active ? true : undefined}
     aria-label={label}
     asChild
    >
     <Link href={href} scroll={false} aria-current={active ? "page" : undefined}>
      <SidePanelMiniMark active={active}>{children}</SidePanelMiniMark>
     </Link>
    </Button>
   </TooltipTrigger>
   <TooltipContent side="right">{label}</TooltipContent>
  </Tooltip>
 );
}

function SidePanelMiniMark({ active, children }: { active: boolean; children: ReactNode }) {
 return (
  <span
   className={cn(
    "flex flex-col items-center justify-center gap-1 text-xs leading-none font-semibold tabular-nums [&_svg]:size-4",
    active && "text-primary",
   )}
  >
   {children}
  </span>
 );
}

export function SidePanelMiniDivider() {
 return (
  <span
   aria-hidden="true"
   className="box-content h-px w-6 shrink-0 bg-border-subtle bg-clip-content py-1"
  />
 );
}

/**
 * Narrow screens: the button that stands in for the panel. It names the current choice
 * and opens the `SidePanelSheet`.
 */
export function SidePanelTrigger({
 label,
 icon,
 meta,
 className,
 children,
 ...props
}: Omit<ComponentProps<typeof Button>, "variant" | "size" | "align" | "asChild"> & {
 label: string;
 icon: ReactNode;
 meta?: ReactNode;
}) {
 return (
  <Button
   type="button"
   variant="outline"
   size="touch"
   align="start"
   aria-haspopup="dialog"
   className={cn("w-full min-w-0", className)}
   {...props}
  >
   <span className="shrink-0 text-primary [&_svg]:size-4">{icon}</span>
   <span className="sr-only">{`${label}: `}</span>
   <span className="min-w-0 flex-1 truncate text-left">{children}</span>
   {meta === undefined ? null : <SidePanelCount>{meta}</SidePanelCount>}
   <ChevronDown data-icon="inline-end" aria-hidden="true" className="text-foreground-muted" />
  </Button>
 );
}

/** Narrow screens: the panel's rows in a sheet from the bottom edge. */
export function SidePanelSheet({
 open,
 onOpenChange,
 label,
 count,
 toolbar,
 footer,
 activeKey,
 ownsScroll = true,
 fitContent = false,
 children,
}: {
 open: boolean;
 onOpenChange: (open: boolean) => void;
 label: string;
 count?: ReactNode;
 toolbar?: ReactNode;
 footer?: ReactNode;
 activeKey?: string;
 ownsScroll?: boolean;
 /** As tall as its rows, for short lists without a search field. */
 fitContent?: boolean;
 children: ReactNode;
}) {
 const common = useTranslations("Common.actions");
 const contentRef = useRef<HTMLDivElement>(null);
 const dragStart = useRef<{ y: number; active: boolean }>({ y: 0, active: false });
 useCloseRequest(open, () => onOpenChange(false));

 const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
  if (event.target instanceof Element && event.target.closest("button")) return;
  dragStart.current = { y: event.clientY, active: true };
  event.currentTarget.setPointerCapture(event.pointerId);
 };
 const drag = (event: ReactPointerEvent<HTMLDivElement>) => {
  if (!dragStart.current.active || !contentRef.current) return;
  const distance = Math.max(0, event.clientY - dragStart.current.y);
  contentRef.current.style.transform = `translateY(${distance}px)`;
 };
 const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
  if (!dragStart.current.active) return;
  dragStart.current.active = false;
  if (event.type === "pointerup" && event.clientY - dragStart.current.y > SHEET_CLOSE_DISTANCE) {
   onOpenChange(false);
   return;
  }
  if (contentRef.current) contentRef.current.style.transform = "";
 };

 return (
  <Dialog open={open} onOpenChange={onOpenChange}>
   <DialogContent
    ref={contentRef}
    placement={fitContent ? "bottomSheetFit" : "bottomSheet"}
    showCloseButton={false}
    aria-describedby={undefined}
    className="sm:max-w-xl"
   >
    <div data-slot="side-panel-sheet" className="flex min-h-0 flex-1 flex-col">
     <div
      className="shrink-0 touch-none"
      onPointerDown={startDrag}
      onPointerMove={drag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
     >
      <div aria-hidden="true" className="flex justify-center pt-2">
       <div className="h-1 w-10 rounded-full bg-border-strong" />
      </div>
      <div className="flex min-h-12 items-center gap-2 pr-1.5 pl-4">
       <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <DialogTitle className="text-base font-semibold">{label}</DialogTitle>
        {count === undefined ? null : <SidePanelCount>{count}</SidePanelCount>}
       </div>
       <DialogClose asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={common("close")}>
         <X />
        </Button>
       </DialogClose>
      </div>
     </div>
     {toolbar ? <div className="grid shrink-0 gap-2 px-3 pb-2">{toolbar}</div> : null}
     <SidePanelBody
      activeKey={activeKey}
      ownsScroll={ownsScroll}
      className="overscroll-contain px-2 pb-3"
     >
      {children}
     </SidePanelBody>
     {footer ? (
      <div className="flex shrink-0 gap-2 border-t border-border-subtle p-3">{footer}</div>
     ) : null}
    </div>
   </DialogContent>
  </Dialog>
 );
}
