import { cn } from "@/lib/utils";

import type { ListeningCover } from "../model/listening-track.schemas";

const toneClassNames: Record<ListeningCover["tone"], string> = {
 accent: "bg-accent-subtle text-accent-text",
 warning: "bg-warning-subtle text-warning-text",
 info: "bg-info-subtle text-info-text",
 success: "bg-success-subtle text-success-text",
 neutral: "bg-surface-muted text-text-secondary",
};

/**
 * The picture of a track or a list: one Chinese character, or four of them for a playlist. It fills
 * the width that `className` gives it. Decoration only, the name always stands beside it.
 */
export function ListeningCoverTile({
 covers,
 className,
}: {
 covers: readonly ListeningCover[];
 className?: string;
}) {
 const isMosaic = covers.length === 4;
 return (
  <span
   aria-hidden="true"
   className={cn(
    "@container grid aspect-square shrink-0 overflow-hidden rounded-lg",
    isMosaic && "grid-cols-2",
    className,
   )}
  >
   {(isMosaic ? covers : covers.slice(0, 1)).map((cover, index) => (
    <span
     key={index}
     lang="zh-CN"
     className={cn(
      "grid aspect-square place-items-center font-hanzi leading-none",
      isMosaic ? "text-[33cqw]" : "text-[66cqw]",
      toneClassNames[cover.tone],
     )}
    >
     {cover.glyph}
    </span>
   ))}
  </span>
 );
}
