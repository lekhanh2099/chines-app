"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, ChevronDown, PictureInPicture2 } from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import {
 BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { GrammarSectionNavigation } from "./BusinessChineseSectionNavigation";

/** Owns the compact grammar table-of-contents dropdown and its focus-return targets. */
export function useBusinessChineseGrammarNavigation() {
 const [isOpen, setIsOpen] = useState(false);
 const triggerRef = useRef<HTMLButtonElement>(null);
 const panelRef = useRef<HTMLElement>(null);
 return { isOpen, setIsOpen, triggerRef, panelRef };
}

export type BusinessChineseGrammarNavigationControls = ReturnType<
 typeof useBusinessChineseGrammarNavigation
>;

export function BusinessChineseGrammarNavigationSummary({
 sectionCount,
 showPipButton,
 isPipActive,
 onOpenPip,
}: {
 sectionCount: number;
 showPipButton: boolean;
 isPipActive: boolean;
 onOpenPip: () => void;
}) {
 return (
  <>
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <Badge variant="default" size="lg" casing="natural">
     {`${sectionCount} điểm ngữ pháp`}
    </Badge>
    {showPipButton ? (
     <Button
      type="button"
      size="compact"
      variant={isPipActive ? "active" : "outline"}
      onClick={onOpenPip}
      title="Mở cửa sổ nổi PiP để ôn tập ngữ pháp"
     >
      <PictureInPicture2 className="size-3.5" />
      <span>{isPipActive ? "Đang mở PiP" : "Cửa sổ nổi (PiP)"}</span>
     </Button>
    ) : null}
   </div>
   <Typography variant="caption" tone="muted" weight="normal">
    Cấu trúc &amp; ví dụ kèm phiên âm
   </Typography>
  </>
 );
}

export function BusinessChineseGrammarNavigationPanel({
 panelRef,
 summary,
 sections,
 onSelect,
}: {
 panelRef: BusinessChineseGrammarNavigationControls["panelRef"];
 summary: ReactNode;
 sections: TextbookLesson["sections"];
 onSelect: (sectionId: string) => void;
}) {
 const t = useTranslations("BusinessChinese");
 return (
  <aside
   ref={panelRef}
   tabIndex={-1}
   aria-label={t("tocLabel")}
   className="max-h-full min-w-0 self-start overflow-y-auto border-r border-border-subtle pr-3 scrollbar-soft"
  >
   <div className="grid min-w-0 gap-2">
    <Typography variant="overline" tone="muted">
     {t("tocLabel")}
    </Typography>
    {summary}
    <GrammarSectionNavigation sections={sections} onSelect={onSelect} />
   </div>
  </aside>
 );
}

export function BusinessChineseGrammarNavigationMenu({
 isOpen,
 setIsOpen,
 triggerRef,
 summary,
 sections,
 onSelect,
}: {
 isOpen: BusinessChineseGrammarNavigationControls["isOpen"];
 setIsOpen: BusinessChineseGrammarNavigationControls["setIsOpen"];
 triggerRef: BusinessChineseGrammarNavigationControls["triggerRef"];
 summary: ReactNode;
 sections: TextbookLesson["sections"];
 onSelect: (sectionId: string) => void;
}) {
 const t = useTranslations("BusinessChinese");
 return (
  <BasePopover.Root open={isOpen} onOpenChange={setIsOpen} modal={false}>
   <BasePopover.Trigger
    render={
     <Button
      ref={triggerRef}
      variant="outline"
      size="toolbar"
      aria-label={t("tocLabel")}
      title={t("tocLabel")}
     />
    }
   >
    <BookOpen data-icon="inline-start" />
    {t("tocLabel")}
    <ChevronDown data-icon="inline-end" />
   </BasePopover.Trigger>
   <BasePopover.Portal>
    <BasePopoverPositioner side="bottom" align="end" sideOffset={6} collisionPadding={8}>
     <BasePopoverPopup variant="moduleMenu" aria-label={t("tocLabel")}>
      <div className="grid content-start gap-2.5 p-1.5">
       {summary}
       <GrammarSectionNavigation
        sections={sections}
        onSelect={(sectionId) => {
         setIsOpen(false);
         onSelect(sectionId);
        }}
       />
      </div>
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </BasePopover.Portal>
  </BasePopover.Root>
 );
}
