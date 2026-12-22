"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, ChevronDown, PictureInPicture2 } from "lucide-react";

import { getScrollContainerForTarget } from "@/components/layout/scroll/app-scroll";
import {
 SidePanel,
 SidePanelMiniItem,
 SidePanelRow,
 SidePanelSheet,
} from "@/components/layout/workspace/side-panel";
import { Button } from "@/components/ui/actions/button";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuGroup,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { HanziInlineText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 splitTrailingTranslation,
 stripLeadingEmoji,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { cn } from "@/lib/utils";

/** Drops a title's own numbering ("1. ", "(一) ", "[2] ") so lists can number it once. */
function withoutLeadingNumber(title: string) {
 return title.replace(/^(?:\([一二三四五六七八九十]+\)|\[\d+\]|\d+\.?)\s+/u, "");
}

type SectionTarget = Pick<TextbookLesson["sections"][number], "id" | "title">;

/** A section's name without its own number, plus the translation-free form used for grammar. */
function sectionLabel(section: SectionTarget, isGrammar: boolean) {
 const heading = withoutLeadingNumber(stripLeadingEmoji(section.title));
 if (!isGrammar) return heading;
 return (
  heading.match(/ – "([^"]+)"/u)?.[1] ??
  splitTrailingTranslation(heading.replace(/^Cấu trúc:\s*/u, "").split(" - ")[0]).source
 );
}

/** The section at the top of the reading area, followed while it scrolls. */
function useActiveSectionId(sections: readonly SectionTarget[]) {
 const [activeSectionId, setActiveSectionId] = useState(sections[0]?.id ?? "");

 useEffect(() => {
  const targets = sections
   .map((section) => document.getElementById(section.id))
   .filter((target) => target !== null);
  const first = targets[0];
  if (!first) return;
  const container = getScrollContainerForTarget(first);
  if (!container) return;

  let frame = 0;
  const updateActiveSection = () => {
   if (frame) return;
   frame = window.requestAnimationFrame(() => {
    frame = 0;
    const top = container.getBoundingClientRect().top;
    const atEnd =
     container.scrollTop > 0 &&
     Math.ceil(container.scrollTop + container.clientHeight) >= container.scrollHeight;
    const current = atEnd
     ? targets.at(-1)
     : targets.findLast((target) => target.getBoundingClientRect().top < top + 1);
    setActiveSectionId(current?.id ?? first.id);
   });
  };

  updateActiveSection();
  container.addEventListener("scroll", updateActiveSection, { passive: true });
  window.addEventListener("resize", updateActiveSection);
  return () => {
   window.cancelAnimationFrame(frame);
   container.removeEventListener("scroll", updateActiveSection);
   window.removeEventListener("resize", updateActiveSection);
  };
 }, [sections]);

 return activeSectionId;
}

/** The numbered table of contents, used in the side panel, its sheet and the toolbar menu. */
export function SectionNavigation({
 sections,
 isGrammar = false,
 onSelect,
}: {
 readonly sections: readonly SectionTarget[];
 readonly isGrammar?: boolean;
 readonly onSelect: (sectionId: string) => void;
}) {
 const t = useTranslations("BusinessChinese");
 const activeSectionId = useActiveSectionId(sections);

 return (
  <nav aria-label={t("tocLabel")} className="grid min-w-0 gap-0.5">
   {sections.map((section, index) => {
    const active = section.id === activeSectionId;
    return (
     <SidePanelRow
      key={section.id}
      leading={index + 1}
      active={active}
      aria-controls={section.id}
      aria-current={active ? "location" : undefined}
      title={stripLeadingEmoji(section.title)}
      onClick={() => onSelect(section.id)}
     >
      <HanziInlineText text={sectionLabel(section, isGrammar)} />
     </SidePanelRow>
    );
   })}
  </nav>
 );
}

function SectionMiniNavigation({
 sections,
 onSelect,
}: {
 readonly sections: readonly SectionTarget[];
 readonly onSelect: (sectionId: string) => void;
}) {
 const t = useTranslations("BusinessChinese");
 const activeSectionId = useActiveSectionId(sections);

 return (
  <nav aria-label={t("tocLabel")} className="flex flex-col items-center gap-1">
   {sections.map((section, index) => {
    const active = section.id === activeSectionId;
    return (
     <SidePanelMiniItem
      key={section.id}
      label={stripLeadingEmoji(section.title)}
      active={active}
      aria-controls={section.id}
      aria-current={active ? "location" : undefined}
      onClick={() => onSelect(section.id)}
     >
      {index + 1}
     </SidePanelMiniItem>
    );
   })}
  </nav>
 );
}

/** Opens the grammar review window; absent where the lesson has no grammar cards. */
export type SectionPipAction = { isActive: boolean; onOpen: () => void };

export function SectionPipButton({ action }: { action: SectionPipAction }) {
 return (
  <Button
   type="button"
   size="toolbar"
   variant={action.isActive ? "active" : "outline"}
   className="flex-1 in-data-[slot=side-panel-sheet]:min-h-11"
   title="Mở cửa sổ nổi PiP để ôn tập ngữ pháp"
   onClick={action.onOpen}
  >
   <PictureInPicture2 data-icon="inline-start" />
   {action.isActive ? "Đang mở PiP" : "Cửa sổ nổi (PiP)"}
  </Button>
 );
}

/** The lesson's table of contents beside the text. */
export function SectionSidePanel({
 sections,
 isGrammar = false,
 pipAction,
 className,
 onSelect,
}: {
 sections: TextbookLesson["sections"];
 isGrammar?: boolean;
 pipAction?: SectionPipAction;
 className?: string;
 onSelect: (sectionId: string) => void;
}) {
 const t = useTranslations("BusinessChinese");
 return (
  <SidePanel
   panelId="textbook-sections"
   inset
   label={t("tocLabel")}
   count={sections.length}
   className={className}
   mini={<SectionMiniNavigation sections={sections} onSelect={onSelect} />}
   footer={pipAction ? <SectionPipButton action={pipAction} /> : undefined}
   miniFooter={
    pipAction ? (
     <SidePanelMiniItem
      label={pipAction.isActive ? "Đang mở PiP" : "Cửa sổ nổi (PiP)"}
      active={pipAction.isActive}
      onClick={pipAction.onOpen}
     >
      <PictureInPicture2 />
     </SidePanelMiniItem>
    ) : undefined
   }
  >
   <SectionNavigation sections={sections} isGrammar={isGrammar} onSelect={onSelect} />
  </SidePanel>
 );
}

/** Below `md`: the table of contents in a sheet, opened from a toolbar button. */
export function SectionSheetNavigation({
 sections,
 isGrammar = false,
 pipAction,
 className,
 onSelect,
}: {
 readonly sections: readonly SectionTarget[];
 readonly isGrammar?: boolean;
 readonly pipAction?: SectionPipAction;
 readonly className?: string;
 readonly onSelect: (sectionId: string) => void;
}) {
 const t = useTranslations("BusinessChinese");
 const [open, setOpen] = useState(false);

 return (
  <>
   <Button
    type="button"
    variant="outline"
    size="toolbar"
    className={cn("shrink-0 md:hidden", className)}
    aria-label={t("tocLabel")}
    aria-haspopup="dialog"
    aria-expanded={open}
    onClick={() => setOpen(true)}
   >
    <BookOpen data-icon="inline-start" className="text-primary" />
    {t("tocLabel")}
    <ChevronDown data-icon="inline-end" />
   </Button>
   <SidePanelSheet
    open={open}
    onOpenChange={setOpen}
    label={t("tocLabel")}
    count={sections.length}
    fitContent
    footer={
     pipAction ? (
      <SectionPipButton
       action={{
        isActive: pipAction.isActive,
        onOpen: () => {
         setOpen(false);
         pipAction.onOpen();
        },
       }}
      />
     ) : undefined
    }
   >
    <SectionNavigation
     sections={sections}
     isGrammar={isGrammar}
     onSelect={(sectionId) => {
      setOpen(false);
      onSelect(sectionId);
     }}
    />
   </SidePanelSheet>
  </>
 );
}

export function CompactSectionNavigation({
 sections,
 onSelect,
 className,
}: {
 readonly sections: readonly SectionTarget[];
 readonly onSelect: (sectionId: string) => void;
 readonly className?: string;
}) {
 const t = useTranslations("BusinessChinese");

 if (sections.length <= 1) return null;

 return (
  <>
   <SectionSheetNavigation sections={sections} onSelect={onSelect} />
   <DropdownMenu modal={false}>
    <DropdownMenuTrigger asChild>
     <Button
      type="button"
      variant="outline"
      size="toolbar"
      className={cn("hidden shrink-0 md:inline-flex", className)}
      aria-label={t("tocLabel")}
      title={t("tocLabel")}
     >
      <BookOpen data-icon="inline-start" className="text-primary" />
      {t("tocLabel")}
      <ChevronDown data-icon="inline-end" />
     </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" width="lg">
     <DropdownMenuLabel>{t("tocLabel")}</DropdownMenuLabel>
     <DropdownMenuGroup>
      {sections.map((section) => (
       <DropdownMenuItem
        key={section.id}
        onClick={() => onSelect(section.id)}
        className="cursor-pointer"
       >
        <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug">
         <HanziInlineText text={stripLeadingEmoji(section.title)} />
        </span>
       </DropdownMenuItem>
      ))}
     </DropdownMenuGroup>
    </DropdownMenuContent>
   </DropdownMenu>
  </>
 );
}

/** Quick-jump list shown while hovering a lesson tab: its sections, e.g. main text and extra readings. */
export function TabSectionMenu({
 sections,
 onSelect,
}: {
 sections: TextbookLesson["sections"];
 onSelect: (sectionId: string) => void;
}) {
 return (
  <nav className="grid min-w-0 gap-0.5">
   {sections.map((section, index) => {
    const title = stripLeadingEmoji(section.title);
    return (
     <Button
      key={section.id}
      type="button"
      size="menu"
      variant="navigation"
      align="start"
      wrap="normal"
      className="min-w-0"
      title={title}
      onClick={() => onSelect(section.id)}
     >
      <span className="min-w-0">
       <HanziInlineText text={`${index + 1}. ${withoutLeadingNumber(title)}`} />
      </span>
     </Button>
    );
   })}
  </nav>
 );
}
