"use client";

import { useState, type ReactNode } from "react";
import {
 Check,
 ChevronDown,
 ChevronLeft,
 ChevronRight,
 Keyboard,
 RotateCcw,
 Shuffle,
 Volume2,
 VolumeX,
 X,
} from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
 BasePopoverTrigger,
} from "@/components/ui/overlays/base-popover";
import {
 DropdownMenu,
 DropdownMenuCheckboxItem,
 DropdownMenuContent,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import {
 Tooltip,
 TooltipContent,
 TooltipProvider,
 TooltipTrigger,
} from "@/components/ui/overlays/tooltip";
import { cn } from "@/lib/utils";
import { ALL_PIP_DICTATION_SECTION_ID, pipDictationModeOptions } from "./pip-dictation-utils";
import type { AmbientPipDictationCardProps } from "./AmbientPipDictationCard";
import type { AmbientPipDictationSession } from "./useAmbientPipDictationSession";

type PipShortcutRow = readonly [keys: string, label: string];

/** Non-modal shortcut reference popover portaled inside the card's own window. */
function PipDictationShortcutLegend({
 container,
 isSentenceDictation,
 hasRecording,
}: {
 container: HTMLElement | undefined;
 isSentenceDictation: boolean;
 hasRecording: boolean;
}) {
 const unit = isSentenceDictation ? "câu" : "từ";
 const rows: PipShortcutRow[] = [
  ["Ctrl", "Phát / tạm dừng"],
  ["⌥/Alt R", "Nghe lại từ đầu"],
  ...(hasRecording ? ([["⌥/Alt ← →", "Tua lùi / tới 2 giây"]] satisfies PipShortcutRow[]) : []),
  ["⌥/Alt ↑ ↓", "Tăng / giảm tốc độ"],
  ["⌥/Alt L", "Bật / tắt lặp lại"],
  ["⌥/Alt H", "Hiện / ẩn gợi ý"],
  ["Ctrl/⌘ ← →", `Chuyển ${unit} trước / sau`],
  ["Enter", `Kiểm tra / sang ${unit} tiếp`],
  ["Esc", "Sửa lại (hoặc dừng phát)"],
 ];

 return (
  <BasePopover.Root modal={false}>
   <BasePopoverTrigger appearance="hint" aria-label="Phím tắt nghe chép" title="Phím tắt nghe chép">
    <Keyboard className="size-3.5" aria-hidden="true" />
   </BasePopoverTrigger>
   <BasePopover.Portal container={container}>
    <BasePopoverPositioner
     side="bottom"
     align="end"
     sideOffset={6}
     collisionPadding={10}
     positionMethod="fixed"
    >
     <BasePopoverPopup variant="menu" initialFocus={false} finalFocus={false}>
      <div className="grid gap-2.5">
       <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5">
        {rows.map(([keys, label]) => (
         <div key={keys} className="contents">
          <kbd>
           <Badge size="sm" casing="natural">
            {keys}
           </Badge>
          </kbd>
          <Typography as="span" variant="caption" tone="muted">
           {label}
          </Typography>
         </div>
        ))}
       </div>
       <Typography as="p" variant="caption" tone="muted" scale="fine" emphasis="italic">
        Phím thường và số 1–6 luôn dành cho bộ gõ tiếng Trung khi đang nhập.
       </Typography>
      </div>
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </BasePopover.Portal>
  </BasePopover.Root>
 );
}

/** Word-dictation mode menu, with the weak-words-only deck when any word is weak. */
function PipDictationModeMenu({
 session,
 container,
}: {
 session: AmbientPipDictationSession;
 container: HTMLElement | undefined;
}) {
 const {
  dictationMode,
  handleSelectDictationMode,
  isWeakOnly,
  weakWordCount,
  handleToggleWeakOnly,
 } = session;
 const activeMode =
  pipDictationModeOptions.find((option) => option.mode === dictationMode) ??
  pipDictationModeOptions[0];
 if (!activeMode) return null;
 const showWeakOnlyOption = isWeakOnly || weakWordCount > 0;
 return (
  <DropdownMenu modal={false}>
   <DropdownMenuTrigger asChild>
    <Button
     type="button"
     variant="outline"
     size="compact"
     aria-label={`Chế độ chép từ: ${activeMode.label}`}
    >
     <span className="sm:hidden">{activeMode.shortLabel}</span>
     <span className="hidden whitespace-nowrap sm:inline">{activeMode.label}</span>
     <ChevronDown className="size-3.5" />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent
    align="end"
    density="compact"
    className="w-max min-w-0"
    container={container}
   >
    <DropdownMenuRadioGroup
     value={dictationMode}
     onValueChange={(value) => {
      const next = pipDictationModeOptions.find((option) => option.mode === value);
      if (next) handleSelectDictationMode(next.mode);
     }}
    >
     {pipDictationModeOptions.map((option) => (
      <DropdownMenuRadioItem
       key={option.mode}
       value={option.mode}
       tone={option.mode === dictationMode ? "accent" : "default"}
      >
       <span className="grid gap-0.5">
        <span className="whitespace-nowrap">{option.label}</span>
        <StudyInstructionText as="span" variant="caption" tone="muted" weight="medium">
         {option.description}
        </StudyInstructionText>
       </span>
      </DropdownMenuRadioItem>
     ))}
    </DropdownMenuRadioGroup>
    {showWeakOnlyOption ? (
     <>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem
       checked={isWeakOnly}
       onCheckedChange={() => handleToggleWeakOnly()}
       tone={isWeakOnly ? "accent" : "default"}
      >
       <span className="grid gap-0.5">
        <span className="whitespace-nowrap">Chỉ từ yếu</span>
        <StudyInstructionText as="span" variant="caption" tone="muted" weight="medium">
         {`${weakWordCount} từ hay sai, gõ chậm hoặc nhầm`}
        </StudyInstructionText>
       </span>
      </DropdownMenuCheckboxItem>
     </>
    ) : null}
   </DropdownMenuContent>
  </DropdownMenu>
 );
}

/** Window title, progress badge and mode / rate / shuffle / auto-speak / shortcuts / close controls. */
export function AmbientPipDictationHeader({
 session,
 lessonTitle,
 isSentenceDictation = false,
 isInline = false,
 onClose,
 extraHeaderActions,
}: {
 session: AmbientPipDictationSession;
 lessonTitle: string;
 isSentenceDictation?: boolean;
 isInline?: boolean;
 onClose: AmbientPipDictationCardProps["onClose"];
 extraHeaderActions: AmbientPipDictationCardProps["extraHeaderActions"];
}) {
 const {
  isCompleted,
  currentIndex,
  totalCount,
  isRetryingMistakes,
  sectionOptions,
  selectedSectionId,
  allSectionItemCount,
  hasRecording,
  handleSelectSection,
  handleCycleRate,
  speechRate,
  isShuffled,
  handleToggleShuffle,
  handleToggleAutoSpeak,
  isAutoSpeak,
  isCurrentWordWeak,
  isWeakOnly,
  doneCount,
 } = session;
 const progressRatio = totalCount > 0 ? Math.min(1, doneCount / totalCount) : 0;
 const [rootElement, setRootElement] = useState<HTMLDivElement | null>(null);
 const activeSection = sectionOptions.find((section) => section.id === selectedSectionId);
 const activeSectionLabel = activeSection ? activeSection.label : `Tất cả (${allSectionItemCount})`;
 const modeTitleLabel = isSentenceDictation
  ? isRetryingMistakes
   ? `${lessonTitle} (Luyện câu sai)`
   : lessonTitle
  : isRetryingMistakes
    ? `${lessonTitle} (Luyện từ sai)`
    : isWeakOnly
      ? `${lessonTitle} (Từ yếu)`
      : lessonTitle;
 return (
  <div
   ref={setRootElement}
   className="relative border-b border-border-default/40 bg-surface-muted/30 px-3 py-1.5"
  >
   <div
    role="progressbar"
    aria-label={isSentenceDictation ? "Số câu đã làm" : "Số từ đã làm"}
    aria-valuemin={0}
    aria-valuemax={totalCount}
    aria-valuenow={doneCount}
    className="absolute inset-x-0 top-0 h-0.5 bg-surface-muted"
   >
    <div
     className="h-full bg-primary transition-[width] duration-300"
     style={{ width: `${progressRatio * 100}%` }}
    />
   </div>
   <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-auto items-center gap-1.5">
     <Badge variant="accent" size="sm" casing="natural" className="shrink-0">
      {isCompleted ? "Xong" : `${currentIndex + 1}/${totalCount}`}
     </Badge>
     {isCurrentWordWeak && !isCompleted ? (
      <Badge
       variant="danger"
       size="sm"
       casing="natural"
       className="shrink-0"
       title="Từ này bạn hay viết sai"
      >
       hay sai
      </Badge>
     ) : null}
     <StudyInstructionText
      tone="secondary"
      weight="bold"
      clamp="one"
      className={cn("min-w-0", isInline && "hidden sm:block")}
     >
      {modeTitleLabel}
     </StudyInstructionText>
    </div>

    <div className="flex min-w-0 flex-wrap items-center gap-1">
     {extraHeaderActions}

     {isSentenceDictation && sectionOptions.length > 1 ? (
      <DropdownMenu modal={false}>
       <DropdownMenuTrigger asChild>
        <Button
         type="button"
         variant="outline"
         size="compact"
         title={activeSectionLabel}
         aria-label={`Chọn phần bài khóa: ${activeSectionLabel}`}
        >
         <span className="max-w-32 truncate">{activeSectionLabel}</span>
         <ChevronDown className="size-3.5 shrink-0" />
        </Button>
       </DropdownMenuTrigger>
       <DropdownMenuContent
        align="end"
        density="compact"
        className="w-max max-w-72 min-w-0"
        container={rootElement?.ownerDocument.body}
       >
        <DropdownMenuRadioGroup value={selectedSectionId} onValueChange={handleSelectSection}>
         {sectionOptions.map((section) => (
          <DropdownMenuRadioItem
           key={section.id}
           value={section.id}
           tone={section.id === selectedSectionId ? "accent" : "default"}
          >
           <span className="grid gap-0.5">
            <span className="truncate">{section.label}</span>
            <StudyInstructionText as="span" variant="caption" tone="muted" weight="medium">
             {`${section.count} câu`}
            </StudyInstructionText>
           </span>
          </DropdownMenuRadioItem>
         ))}
         <DropdownMenuRadioItem
          value={ALL_PIP_DICTATION_SECTION_ID}
          tone={selectedSectionId === ALL_PIP_DICTATION_SECTION_ID ? "accent" : "default"}
         >
          <span className="grid gap-0.5">
           <span>Tất cả bài khóa</span>
           <StudyInstructionText as="span" variant="caption" tone="muted" weight="medium">
            {`${allSectionItemCount} câu`}
           </StudyInstructionText>
          </span>
         </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
       </DropdownMenuContent>
      </DropdownMenu>
     ) : null}

     {!isSentenceDictation ? (
      <PipDictationModeMenu session={session} container={rootElement?.ownerDocument.body} />
     ) : null}

     <Button
      type="button"
      variant="ghost"
      size="compact"
      className="tabular-nums"
      onClick={handleCycleRate}
      title={`Tốc độ đọc: ${speechRate}x (Bấm để đổi hoặc Alt+↑/↓)`}
      aria-label={`Tốc độ đọc ${speechRate}x`}
     >
      <span>{`${speechRate}x`}</span>
     </Button>

     <Button
      type="button"
      variant={isShuffled ? "active" : "ghost"}
      size="toolbar"
      onClick={handleToggleShuffle}
      title={
       isShuffled
        ? "Đang xáo trộn (Bấm để theo thứ tự sách)"
        : isSentenceDictation
          ? "Xáo trộn câu (Shuffle)"
          : "Xáo trộn từ vựng (Shuffle)"
      }
      aria-label={
       isShuffled
        ? isSentenceDictation
         ? "Tắt xáo trộn câu"
         : "Tắt xáo trộn từ"
        : isSentenceDictation
          ? "Bật xáo trộn câu"
          : "Bật xáo trộn từ"
      }
     >
      <Shuffle className="size-3.5" />
     </Button>

     <Button
      type="button"
      variant="ghost"
      size="toolbar"
      onClick={handleToggleAutoSpeak}
      aria-label={
       isAutoSpeak
        ? isSentenceDictation
         ? "Tắt tự động đọc câu"
         : "Tắt tự động đọc từ"
        : isSentenceDictation
          ? "Bật tự động đọc câu"
          : "Bật tự động đọc từ"
      }
     >
      {isAutoSpeak ? (
       <Volume2 className="size-3.5 text-primary" />
      ) : (
       <VolumeX className="size-3.5" />
      )}
     </Button>

     <PipDictationShortcutLegend
      container={rootElement?.ownerDocument.body}
      isSentenceDictation={isSentenceDictation}
      hasRecording={hasRecording}
     />

     {onClose ? (
      <Button
       type="button"
       variant="ghost"
       size="toolbar"
       onClick={onClose}
       aria-label="Đóng cửa sổ nổi"
      >
       <X className="size-3.5" />
      </Button>
     ) : null}
    </div>
   </div>
  </div>
 );
}

/** An icon-only footer action with a tooltip that opens inside the card's own window. */
function FooterIconButton({
 label,
 container,
 children,
 ...buttonProps
}: Omit<React.ComponentProps<typeof Button>, "aria-label" | "size"> & {
 label: string;
 container: HTMLElement | undefined;
 children: ReactNode;
}) {
 return (
  <Tooltip>
   <TooltipTrigger asChild>
    <Button type="button" size="toolbar" aria-label={label} {...buttonProps}>
     {children}
    </Button>
   </TooltipTrigger>
   <TooltipContent container={container}>{label}</TooltipContent>
  </Tooltip>
 );
}

/** Previous / check-or-edit / next icon navigation and the progress counter. */
export function AmbientPipDictationFooter({
 session,
 isSentenceDictation = false,
}: {
 session: AmbientPipDictationSession;
 isSentenceDictation?: boolean;
}) {
 const {
  currentIndex,
  isCompleted,
  handlePrev,
  isChecked,
  handleEditAgain,
  answer,
  handleCheck,
  handleNext,
  totalCount,
 } = session;
 const [rootElement, setRootElement] = useState<HTMLDivElement | null>(null);
 const container = rootElement?.ownerDocument.body;
 const unit = isSentenceDictation ? "Câu" : "Từ";
 const keepFocusOnMouseDown = (event: React.MouseEvent<HTMLButtonElement>) => {
  event.preventDefault();
 };
 return (
  <div
   ref={setRootElement}
   className="flex items-center justify-between border-t border-border-default/40 bg-surface-muted/20 px-3 py-1.5 text-xs"
  >
   <TooltipProvider>
    <div className="flex items-center gap-1.5">
     <FooterIconButton
      variant="outline"
      label={`${unit} trước (Ctrl/⌘ ←)`}
      container={container}
      disabled={currentIndex === 0 && !isCompleted}
      onMouseDown={keepFocusOnMouseDown}
      onClick={handlePrev}
     >
      <ChevronLeft className="size-4" />
     </FooterIconButton>

     {!isCompleted ? (
      isChecked ? (
       <FooterIconButton
        variant="outline"
        label={`Sửa lại ${unit.toLowerCase()} này (Esc)`}
        container={container}
        onMouseDown={keepFocusOnMouseDown}
        onClick={handleEditAgain}
       >
        <RotateCcw className="size-4" />
       </FooterIconButton>
      ) : (
       <FooterIconButton
        variant="default"
        label="Kiểm tra (Enter)"
        container={container}
        disabled={!answer.trim()}
        onMouseDown={keepFocusOnMouseDown}
        onClick={handleCheck}
       >
        <Check className="size-4" />
       </FooterIconButton>
      )
     ) : null}

     <FooterIconButton
      variant={isChecked ? "default" : "outline"}
      label={`${unit} tiếp theo${isChecked ? " (Enter)" : ""}`}
      container={container}
      disabled={isCompleted}
      onMouseDown={keepFocusOnMouseDown}
      onClick={handleNext}
     >
      <ChevronRight className="size-4" />
     </FooterIconButton>
    </div>
   </TooltipProvider>

   <div className="flex items-center gap-1">
    <StudyInstructionText variant="caption" tone="muted">
     {isCompleted ? "Đã xong:" : "Phần:"}
    </StudyInstructionText>
    <StudyInstructionText variant="caption" tone="secondary" weight="bold">
     {isCompleted ? `${totalCount}/${totalCount}` : `${currentIndex + 1}/${totalCount}`}
    </StudyInstructionText>
   </div>
  </div>
 );
}
