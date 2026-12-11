"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import {
 BasePopover as Popover,
 BasePopoverPopup,
 BasePopoverPositioner,
 BasePopoverTrigger,
} from "@/components/ui/overlays/base-popover";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { separableVerbStructureColors } from "@/features/reader/components/learner-glyphs";
import { cn } from "@/lib/utils";

/** The "(i)" beside the separable-verb toggle: which color marks which structure. */
export function SeparableVerbLegendHint() {
 const t = useTranslations("Reader.study.chrome.tools");
 const rows = [
  {
   id: "verb-object",
   sample: "聊天",
   pinyin: "liáo tiān",
   label: t("separableVerbStructures.verbObject"),
   example: t("separableVerbStructures.verbObjectExample"),
  },
  {
   id: "verb-complement",
   sample: "看见",
   pinyin: "kàn jiàn",
   label: t("separableVerbStructures.verbComplement"),
   example: t("separableVerbStructures.verbComplementExample"),
  },
  {
   id: "subject-predicate",
   sample: "头疼",
   pinyin: "tóu téng",
   label: t("separableVerbStructures.subjectPredicate"),
   example: t("separableVerbStructures.subjectPredicateExample"),
  },
 ];

 return (
  <Popover.Root>
   <BasePopoverTrigger
    appearance="hint"
    openOnHover
    delay={150}
    closeDelay={120}
    aria-label={t("separableVerbLegendLabel")}
   >
    <Info />
   </BasePopoverTrigger>
   <Popover.Portal>
    <BasePopoverPositioner side="bottom" align="start" sideOffset={6} collisionPadding={12}>
     <BasePopoverPopup variant="lookup">
      <div className="grid gap-3 p-3">
       <Typography as="p" variant="label" tone="muted" weight="semibold">
        {t("separableVerbLegend")}
       </Typography>
       <ul className="grid gap-2.5">
        {rows.map((row) => {
         const colors = separableVerbStructureColors(row.id);
         return (
          <li key={row.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3">
           <span className="grid justify-items-center gap-0.5">
            <PinyinText variant="caption" tone="inherit" className={colors.pinyin}>
             {row.pinyin}
            </PinyinText>
            <HanziText
             size="medium"
             leading="none"
             className={cn("underline decoration-[1.5px] underline-offset-[0.22em]", colors.hanzi)}
            >
             {row.sample}
            </HanziText>
           </span>
           <span className="grid min-w-0 gap-0.5">
            <Typography as="span" variant="bodySmall" tone="default" weight="semibold">
             {row.label}
            </Typography>
            <Typography as="span" variant="caption" tone="muted" lang="zh-CN">
             {row.example}
            </Typography>
           </span>
          </li>
         );
        })}
       </ul>
      </div>
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </Popover.Portal>
  </Popover.Root>
 );
}
