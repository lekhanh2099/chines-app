"use client";

import { ChevronDown, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import {
 HanziText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";

/** A quiet "Ví dụ" trigger that shows one example sentence in a popover instead of growing the card. */
export function VocabExamplePopover({
 hanzi,
 example,
 showTranslation,
 label,
}: {
 hanzi: string;
 example: HanziHomeVocabItem["examples"][number];
 showTranslation: boolean;
 label: string;
}) {
 const tCommon = useTranslations("Common.actions");

 return (
  <BasePopover.Root>
   <BasePopover.Trigger render={<Button type="button" variant="ghost" size="compact" />}>
    {label}
    <ChevronDown className="size-3.5" />
   </BasePopover.Trigger>
   <BasePopover.Portal>
    <BasePopoverPositioner side="bottom" align="start" sideOffset={6} collisionPadding={12}>
     <BasePopoverPopup variant="lookup">
      <div className="grid gap-2 p-3">
       <div className="flex items-center justify-between gap-2">
        <Typography as="span" variant="bodySmall" weight="bold">
         {label}
         {example.source_ref ? (
          <Typography as="span" variant="bodySmall" tone="muted">
           {` · ${example.source_ref}`}
          </Typography>
         ) : null}
        </Typography>
        <BasePopover.Close
         render={<Button type="button" variant="ghost" size="icon-sm" />}
         aria-label={tCommon("close")}
        >
         <X />
        </BasePopover.Close>
       </div>
       <HanziText as="p" size="inherit" variant="body" leading="relaxed" wrapping="preWrap">
        <ContextualHanzi text={example.zh} pinyin={example.pinyin} keyword={hanzi} />
       </HanziText>
       {showTranslation && example.vi ? (
        <TranslationText variant="bodySmall">{example.vi}</TranslationText>
       ) : null}
      </div>
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </BasePopover.Portal>
  </BasePopover.Root>
 );
}
