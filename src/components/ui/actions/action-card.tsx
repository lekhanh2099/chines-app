import * as React from "react";
import type { VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { focusRingClassName } from "@/components/ui/focus-ring";
import { cardVariants } from "@/components/ui/layout/card";
import { cn } from "@/lib/utils";

type ActionCardProps = React.ComponentProps<"button"> & {
 asChild?: boolean;
 padding?: VariantProps<typeof cardVariants>["padding"];
 surface?: "card" | "flush";
};

function ActionCard({
 className,
 padding,
 surface = "card",
 asChild = false,
 ...props
}: ActionCardProps) {
 const Comp = asChild ? Slot.Root : "button";

 return (
  <Comp
   data-slot="action-card"
   data-surface={surface}
   className={cn(
    surface === "flush"
     ? cn(
        "cursor-pointer bg-transparent transition-colors hover:bg-surface-muted/35",
        focusRingClassName,
       )
     : cardVariants({ variant: "interactive", padding }),
    "text-left disabled:cursor-not-allowed disabled:opacity-50",
    className,
   )}
   {...(!asChild ? { type: "button" } : {})}
   {...props}
  />
 );
}

export { ActionCard };
export type { ActionCardProps };
