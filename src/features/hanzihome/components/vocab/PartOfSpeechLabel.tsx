import { Fragment } from "react";

import { Typography } from "@/components/ui/display/typography";
import type { PartOfSpeechTag } from "@/features/hanzihome/utils/part-of-speech";

function sentenceCase(label: string) {
 return label.charAt(0).toLocaleUpperCase("vi") + label.slice(1);
}

/** Quiet "Động từ · Danh từ" label naming each recognized part of speech. */
export function PartOfSpeechLabel({ tags }: { tags: readonly PartOfSpeechTag[] }) {
 if (tags.length === 0) return null;
 return (
  <Typography
   as="span"
   variant="bodySmall"
   tone="info"
   weight="semibold"
   className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5"
  >
   {tags.map((tag, index) => (
    <Fragment key={tag.key}>
     {index > 0 ? <span aria-hidden="true">·</span> : null}
     <span className="whitespace-nowrap">{sentenceCase(tag.vi)}</span>
    </Fragment>
   ))}
  </Typography>
 );
}
