"use client";

import { useState, type ReactNode } from "react";
import {
 Check,
 ChevronDown,
 ChevronLeft,
 ChevronRight,
 RotateCcw,
 Shuffle,
 Volume2,
 VolumeX,
 X,
} from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import {
 Tooltip,
 TooltipContent,
 TooltipProvider,
 TooltipTrigger,
} from "@/components/ui/overlays/tooltip";
import { cn } from "@/lib/utils";
import { pipDictationModeOptions } from "./pip-dictation-utils";
import type { AmbientPipDictationCardProps } from "./AmbientPipDictationCard";
import type { AmbientPipDictationSession } from "./useAmbientPipDictationSession";

/** Window title, progress badge and mode / rate / shuffle / auto-speak / close controls. */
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
  dictationMode,
  handleSelectDictationMode,
  handleCycleRate,
  speechRate,
  isShuffled,
  handleToggleShuffle,
  handleToggleAutoSpeak,
  isAutoSpeak,
 } = session;
 const [rootElement, setRootElement] = useState<HTMLDivElement | null>(null);
 const activeMode =
  pipDictationModeOptions.find((option) => option.mode === dictationMode) ??
  pipDictationModeOptions[0];
 const modeTitleLabel = isSentenceDictation
  ? isRetryingMistakes
   ? `${lessonTitle} (Luyện câu sai)`
   : lessonTitle
  : isRetryingMistakes
    ? `${lessonTitle} (Luyện từ sai)`
    : lessonTitle;
 return (
  <div
   ref={setRootElement}
   className="border-b border-border-default/40 bg-surface-muted/30 px-3 py-1.5"
  >
   <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-auto items-center gap-1.5">
     <Badge variant="accent" size="sm" casing="natural" className="shrink-0">
      {isCompleted ? "Xong" : `${currentIndex + 1}/${totalCount}`}
     </Badge>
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

     {!isSentenceDictation && activeMode ? (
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
        container={rootElement?.ownerDocument.body}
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
       </DropdownMenuContent>
      </DropdownMenu>
     ) : null}

     <Button
      type="button"
      variant="ghost"
      size="compact"
      onClick={handleCycleRate}
      title={`Tốc độ đọc: ${speechRate}x (Bấm để đổi 0.8x / 1.0x / 1.2x)`}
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
      label={`${unit} trước (←)`}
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
