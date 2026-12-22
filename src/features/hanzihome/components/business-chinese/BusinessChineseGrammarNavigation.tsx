"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import {
 BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 SectionNavigation,
 SectionPipButton,
 SectionSheetNavigation,
 type SectionPipAction,
} from "./BusinessChineseSectionNavigation";

/**
 * The grammar table of contents where the side panel has no room: a sheet on phones,
 * a popover on wider screens.
 */
export function BusinessChineseGrammarNavigationMenu({
 sections,
 pipAction,
 onSelect,
}: {
 sections: TextbookLesson["sections"];
 pipAction?: SectionPipAction;
 onSelect: (sectionId: string) => void;
}) {
 const t = useTranslations("BusinessChinese");
 const [isOpen, setIsOpen] = useState(false);

 return (
  <>
   <SectionSheetNavigation
    sections={sections}
    isGrammar
    pipAction={pipAction}
    onSelect={onSelect}
   />
   <BasePopover.Root open={isOpen} onOpenChange={setIsOpen} modal={false}>
    <BasePopover.Trigger
     render={
      <Button
       variant="outline"
       size="toolbar"
       className="hidden md:inline-flex"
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
       <div className="grid content-start gap-2 p-1.5">
        {pipAction ? (
         <SectionPipButton
          action={{
           isActive: pipAction.isActive,
           onOpen: () => {
            setIsOpen(false);
            pipAction.onOpen();
           },
          }}
         />
        ) : null}
        <SectionNavigation
         sections={sections}
         isGrammar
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
  </>
 );
}
