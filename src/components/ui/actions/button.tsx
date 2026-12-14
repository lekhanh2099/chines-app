import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

const navigationRailClassName =
 "border-transparent font-medium text-foreground-muted hover:bg-surface-muted hover:text-foreground aria-[current=page]:bg-surface-muted/90 aria-[current=page]:font-semibold aria-[current=page]:text-primary aria-pressed:bg-surface-muted aria-pressed:font-semibold aria-pressed:text-primary data-[active=true]:bg-surface-muted data-[active=true]:text-primary [@media(pointer:coarse)]:min-h-11 " +
 "aria-[current=page]:not-data-[size=icon]:relative aria-[current=page]:not-data-[size=icon]:before:pointer-events-none aria-[current=page]:not-data-[size=icon]:before:absolute aria-[current=page]:not-data-[size=icon]:before:inset-y-1.5 aria-[current=page]:not-data-[size=icon]:before:left-0 aria-[current=page]:not-data-[size=icon]:before:w-0.5 aria-[current=page]:not-data-[size=icon]:before:rounded-full aria-[current=page]:not-data-[size=icon]:before:bg-primary";

const buttonVariants = cva("group/button ui-btn", {
 variants: {
  variant: {
   default:
    "border-primary bg-primary text-primary-foreground shadow-theme-sm hover:border-primary-hover hover:bg-primary-hover tactile:not-aria-invalid:border-transparent tactile:not-aria-invalid:hover:border-border-strong tactile:hover:shadow-tactile-pill tactile:shadow-tactile-pill",
   outline: "ui-btn-outline",
   secondary:
    "border-border-default bg-surface-muted text-foreground hover:bg-surface-hover aria-expanded:bg-surface-hover aria-expanded:text-foreground",
   ghost: "ui-btn-ghost",
   navigation:
    "border-transparent text-foreground-muted hover:bg-surface-muted hover:text-foreground",
   navigationActive: "border-border-default/80 bg-surface text-primary font-semibold shadow-xs",
   navigationRail: navigationRailClassName,
   segmentedActive:
    "border-border-subtle bg-surface text-primary font-semibold [&_[data-slot=typography]]:text-inherit tactile:border-transparent tactile:shadow-tactile-pill",
   railDock:
    "border-transparent tactile:bg-transparent tactile:text-inverse-muted tactile:hover:bg-inverse-surface-raised tactile:hover:border-inverse-muted/40 tactile:hover:shadow-tactile-dock tactile:hover:text-inverse-foreground tactile:aria-[current=page]:bg-inverse-surface-raised tactile:aria-[current=page]:text-inverse-foreground tactile:aria-[current=page]:shadow-tactile-pill tactile:data-[active=true]:bg-inverse-surface-raised tactile:data-[active=true]:text-inverse-foreground tactile:data-[active=true]:shadow-tactile-pill",
   tactileNav:
    navigationRailClassName +
    " tactile:hover:bg-surface-raised/70 tactile:hover:border-border-default tactile:hover:shadow-tactile-pill tactile:aria-[current=page]:bg-surface-raised tactile:aria-[current=page]:text-foreground tactile:aria-[current=page]:shadow-tactile-pill tactile:aria-[current=page]:before:hidden tactile:aria-pressed:bg-surface-raised tactile:aria-pressed:text-foreground tactile:aria-pressed:shadow-tactile-pill",
   tabUnderline:
    "relative rounded-none border-0 bg-transparent font-medium text-foreground-muted hover:bg-transparent hover:text-foreground aria-selected:font-semibold aria-selected:text-primary aria-selected:after:absolute aria-selected:after:inset-x-1 aria-selected:after:bottom-0 aria-selected:after:h-0.5 aria-selected:after:rounded-full aria-selected:after:bg-primary",
   active: "app-active-item [&_[data-slot=typography]]:text-inherit",
   surface:
    "border-border-default bg-bg-subtle text-text-secondary hover:bg-bg-elevated hover:text-text-primary",
   surfaceCard: "border-border-default bg-bg-card text-text-primary hover:bg-bg-elevated",
   avatar: "border-border-default bg-accent-subtle text-accent-text hover:bg-bg-elevated",
   avatarWarning: "border-warning/35 bg-warning-subtle text-warning-text hover:bg-bg-elevated",
   menu:
    "w-full justify-start border-transparent bg-transparent text-text-primary shadow-none hover:bg-muted data-[highlighted]:bg-muted",
   menuActive:
    "app-active-item w-full justify-start shadow-none [&_[data-slot=typography]]:text-inherit",
   menuDestructive:
    "w-full justify-start border-transparent bg-transparent text-danger-text shadow-none hover:bg-danger-subtle focus-visible:border-danger/40 focus-visible:ring-danger/20",
   destructive:
    "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
   warning:
    "border-warning/30 bg-warning-subtle text-warning-text hover:bg-warning-subtle focus-visible:border-warning/50 focus-visible:ring-warning/20",
   dashed:
    "border-dashed border-border-default bg-transparent text-text-muted hover:border-primary/30 hover:bg-bg-subtle hover:text-text-primary",
   success:
    "border-success bg-success-subtle text-success-text hover:bg-success-subtle focus-visible:border-success focus-visible:ring-success/20",
   swatch:
    "border-border-default opacity-80 hover:border-primary/45 hover:opacity-100 aria-pressed:border-primary aria-pressed:opacity-100",
   link: "text-primary underline-offset-4 hover:underline",
  },
  size: {
   touch:
    "min-h-11 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
   compact: "ui-btn-compact",
   toolbar:
    "h-9 min-h-9 gap-1.5 rounded-lg px-2.5 text-sm has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
   menu: "min-h-12 gap-2.5 rounded-lg px-3 py-2 text-sm",
   sm: "min-h-11 gap-1 rounded-lg px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
   lg: "min-h-11 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
   icon: "size-11",
   "icon-xs": "ui-btn-icon-xs",
   "icon-sm": "size-10 rounded-lg in-data-[slot=button-group]:rounded-lg",
   "icon-lg": "size-11",
   "icon-toolbar": "size-9 rounded-lg",
   "icon-round": "size-10 rounded-full",
   inline:
    "min-h-0 min-w-[1.25em] h-auto gap-0 rounded-md px-0.5 py-0.5 align-baseline font-inherit leading-[inherit] select-text",
   tab: "h-9 min-h-9 gap-1.5 rounded-lg px-2 sm:h-11 sm:min-h-11 sm:gap-2 sm:px-3",
   tabRail:
    "h-10 min-h-10 gap-1.5 px-2.5 text-sm [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-h-11",
   quickSettings: "min-h-10 gap-2 px-2 text-sm [@media(pointer:coarse)]:min-h-11",
   tile: "min-h-11 h-auto flex-col gap-1.5 rounded-lg px-1 py-2 text-xs",
  },
  align: {
   center: "justify-center text-center",
   start: "justify-start text-left",
   between: "justify-between",
  },
  wrap: {
   nowrap: "whitespace-nowrap",
   normal: "whitespace-normal",
  },
  layout: {
   inline: "inline-flex",
   grid: "grid",
  },
  emphasis: {
   normal: "",
   overline: "uppercase tracking-wide",
  },
  validation: {
   none: "",
   warning: "border-warning/45",
   success: "border-success/35",
   dropTarget: "hover:border-accent/60",
  },
 },
 compoundVariants: [
  {
   variant: ["outline", "secondary", "surface", "surfaceCard"],
   class:
    "tactile:not-aria-invalid:border-transparent tactile:not-aria-invalid:hover:border-border-strong tactile:hover:shadow-tactile-pill tactile:bg-surface-raised/85 tactile:shadow-tactile-card tactile:hover:bg-surface-raised",
  },
  {
   size: "tile",
   class: "justify-start text-center",
  },
 ],
 defaultVariants: {
  variant: "default",
  size: "touch",
  align: "center",
  wrap: "nowrap",
  layout: "inline",
  emphasis: "normal",
  validation: "none",
 },
});

function Button({
 className,
 variant = "default",
 size = "touch",
 align = "center",
 wrap = "nowrap",
 layout = "inline",
 emphasis = "normal",
 validation = "none",
 asChild = false,
 ...props
}: React.ComponentProps<"button"> &
 VariantProps<typeof buttonVariants> & {
  asChild?: boolean;
 }) {
 const Comp = asChild ? Slot.Root : "button";

 return (
  <Comp
   data-slot="button"
   data-variant={variant}
   data-size={size}
   className={cn(
    buttonVariants({ variant, size, align, wrap, layout, emphasis, validation, className }),
   )}
   {...(!asChild ? { type: "button" } : {})}
   {...props}
  />
 );
}

export { Button, buttonVariants };
