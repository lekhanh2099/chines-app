import Image from "next/image";
import { useId } from "react";

import { cn } from "@/lib/utils";

export function AppLogoMark({ className }: { className?: string }) {
 const filterId = `zhuo-palette-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

 return (
  <div className={cn("size-10 shrink-0 select-none", className)} aria-hidden="true">
   <svg className="absolute size-0">
    <defs>
     <filter id={filterId} colorInterpolationFilters="sRGB">
      <feFlood floodColor="var(--theme-primary)" result="palette" />
      <feBlend in="SourceGraphic" in2="palette" mode="luminosity" />
      <feComposite in2="SourceGraphic" operator="in" />
     </filter>
    </defs>
   </svg>
   <Image
    src="/zhuo-app.svg"
    alt=""
    width={40}
    height={40}
    className="size-full"
    style={{ filter: `url(#${filterId})` }}
   />
  </div>
 );
}
