"use client";

import { useState, type ComponentProps } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Input } from "@/components/ui/forms/input";
import { Switch } from "@/components/ui/forms/switch";
import {
 BasePopover as Popover,
 BasePopoverPopup,
 BasePopoverPositioner,
} from "@/components/ui/overlays/base-popover";
import { cn } from "@/lib/utils";
import { PEN_COLORS, type usePdfPageInk } from "@/features/reading/pdf/usePdfPageInk";

export type PdfPageInk = ReturnType<typeof usePdfPageInk>;

/** Tool buttons that open the tool's options when the tool in use is pressed again. */
export function useNotePdfToolChoice(ink: PdfPageInk) {
 const [optionsOpen, setOptionsOpen] = useState(false);
 const [anchor, setAnchor] = useState<HTMLElement>();
 const openOptions = (button: HTMLElement) => {
  setAnchor(button);
  setOptionsOpen(true);
 };
 const press = (button: HTMLElement, active: boolean, choose: () => void) => {
  if (active) {
   if (optionsOpen) setOptionsOpen(false);
   else openOptions(button);
   return;
  }
  setOptionsOpen(false);
  choose();
 };
 const chooseTool = (button: HTMLElement, tool: PdfPageInk["drawingTool"]) =>
  press(button, tool !== null && ink.drawingTool === tool, () => ink.setDrawingTool(tool));
 const choosePen = (button: HTMLElement, index: number) =>
  press(button, ink.drawingTool === "pen" && ink.penIndex === index, () => ink.choosePen(index));

 return { optionsOpen, setOptionsOpen, anchor, openOptions, chooseTool, choosePen };
}

/** The active tool's options, beside the button that opened them. */
export function NotePdfToolOptionsPopover({
 ink,
 choice,
 side,
}: {
 ink: PdfPageInk;
 choice: ReturnType<typeof useNotePdfToolChoice>;
 side: ComponentProps<typeof BasePopoverPositioner>["side"];
}) {
 return (
  <Popover.Root
   open={choice.optionsOpen && ink.drawingTool !== null}
   onOpenChange={choice.setOptionsOpen}
  >
   <Popover.Portal>
    <BasePopoverPositioner
     anchor={choice.anchor}
     side={side}
     align="center"
     sideOffset={8}
     collisionPadding={8}
    >
     <BasePopoverPopup variant="menu">
      <NotePdfToolOptions ink={ink} />
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </Popover.Portal>
  </Popover.Root>
 );
}

/** The name of a pen colour; a custom one is named by its value. */
export function usePenColorName() {
 const t = useTranslations("Notes.editor.pdf");
 // Names for PEN_COLORS, in the same order.
 const names = [
  t("colors.red"),
  t("colors.blue"),
  t("colors.green"),
  t("colors.orange"),
  t("colors.black"),
 ];
 return (color: string) => names[PEN_COLORS.indexOf(color)] ?? color;
}

/** A round sample of an ink colour. */
export function InkSwatch({ color }: { color: string }) {
 return (
  <span
   aria-hidden="true"
   className="size-5 rounded-full border border-border-strong"
   style={{ backgroundColor: color }}
  />
 );
}

/** The five pen colours. */
export function NotePdfColorSwatches({ ink, className }: { ink: PdfPageInk; className?: string }) {
 const reader = useTranslations("Reader.pdf");
 const colorName = usePenColorName();

 return (
  <div
   className={cn("flex items-center gap-0.5", className)}
   role="group"
   aria-label={reader("penColor")}
  >
   {PEN_COLORS.map((preset) => (
    <Button
     key={preset}
     type="button"
     size="icon-toolbar"
     variant={ink.color === preset ? "active" : "ghost"}
     aria-label={colorName(preset)}
     aria-pressed={ink.color === preset}
     onClick={() => ink.setColor(preset)}
    >
     <InkSwatch color={preset} />
    </Button>
   ))}
  </div>
 );
}

/** Stroke width (pen/highlighter) or eraser size, with a live preview. */
function NotePdfToolOptions({ ink }: { ink: PdfPageInk }) {
 const reader = useTranslations("Reader.pdf");
 const { drawingTool, width, setWidth, eraserSize, setEraserSize, color } = ink;

 if (drawingTool === "eraser") {
  return (
   <div className="grid gap-3">
    <label className="grid gap-2 px-1">
     <Typography as="span" variant="label">
      {reader("eraserSize", { size: eraserSize })}
     </Typography>
     <Input
      type="range"
      min={12}
      max={56}
      value={eraserSize}
      onChange={(event) => setEraserSize(Number(event.target.value))}
     />
    </label>
    <NotePdfInkSwitch
     label={reader("eraserReturns")}
     hint={reader("eraserReturnsHint")}
     checked={ink.eraserReturns}
     onCheckedChange={ink.setEraserReturns}
    />
   </div>
  );
 }

 const highlighter = drawingTool === "highlighter";
 const previewWidth = highlighter ? Math.max(12, width * 4) : width;
 return (
  <div className="grid gap-3">
   {highlighter ? null : <NotePdfColorSwatches ink={ink} className="justify-center" />}
   <label className="grid gap-2 px-1">
    <Typography as="span" variant="label">
     {reader("strokeWidth", { width })}
    </Typography>
    <svg viewBox="0 0 200 40" className="h-10 w-full" aria-hidden="true">
     <path
      d="M 12 28 C 60 4, 120 36, 188 14"
      fill="none"
      stroke={highlighter ? "#facc15" : color}
      strokeOpacity={highlighter ? 0.42 : 1}
      strokeLinecap="round"
      strokeWidth={Math.min(previewWidth, 30)}
     />
    </svg>
    <Input
     type="range"
     min={1}
     max={12}
     value={width}
     onChange={(event) => setWidth(Number(event.target.value))}
    />
   </label>
   {drawingTool === "pen" ? (
    <NotePdfInkSwitch
     label={reader("scribbleErase")}
     hint={reader("scribbleEraseHint")}
     checked={ink.scribbleErase}
     onCheckedChange={ink.setScribbleErase}
    />
   ) : null}
  </div>
 );
}

/** One on/off ink preference with its explanation. */
function NotePdfInkSwitch({
 label,
 hint,
 checked,
 onCheckedChange,
}: {
 label: string;
 hint: string;
 checked: boolean;
 onCheckedChange: (checked: boolean) => void;
}) {
 return (
  <label className="flex items-center justify-between gap-3 px-1">
   <span className="grid min-w-0 gap-0.5">
    <Typography as="span" variant="label">
     {label}
    </Typography>
    <Typography as="span" variant="caption" tone="muted">
     {hint}
    </Typography>
   </span>
   <Switch checked={checked} onCheckedChange={onCheckedChange} />
  </label>
 );
}
