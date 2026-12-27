"use client";

import {
 useRef,
 useState,
 type KeyboardEvent,
 type PointerEvent,
 type ReactNode,
 type RefObject,
} from "react";
import { Eraser, GripHorizontal, Hand, Highlighter, Pen, Redo2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";
import {
 InkSwatch,
 NotePdfToolOptionsPopover,
 useNotePdfToolChoice,
 usePenColorName,
 type PdfPageInk,
} from "./NotePdfToolOptions";

const placeStorage = {
 key: "hanzihome-pdf-palette",
 version: 1,
 schema: z.object({ atEnd: z.boolean(), top: z.number().min(0).max(1) }),
 fallback: { atEnd: false, top: 0.5 },
};

const clampShare = (value: number) => Math.min(1, Math.max(0, value));

/** Where the tool palette stands: which side, and how far down (0 top, 1 bottom). Remembered. */
export function useNotePdfPalettePlace() {
 const [place, setPlace] = useState(() => readVersionedStorage(getBrowserStorage(), placeStorage));
 const move = (atEnd: boolean, top: number) => {
  const next = { atEnd, top: clampShare(top) };
  setPlace(next);
  writeVersionedStorage(getBrowserStorage(), placeStorage, next);
 };
 return { ...place, move };
}

type PalettePlace = ReturnType<typeof useNotePdfPalettePlace>;

/** Drags the palette by its grip along either side of the PDF; arrow keys do the same. */
function usePaletteDrag(place: PalettePlace, paletteRef: RefObject<HTMLDivElement | null>) {
 const grabRef = useRef(0);

 return {
  onPointerDown: (event: PointerEvent<HTMLElement>) => {
   event.currentTarget.setPointerCapture(event.pointerId);
   grabRef.current = event.clientY - (paletteRef.current?.getBoundingClientRect().top ?? 0);
  },
  onPointerMove: (event: PointerEvent<HTMLElement>) => {
   const palette = paletteRef.current;
   const area = palette?.parentElement?.getBoundingClientRect();
   if (!palette || !area || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
   const room = Math.max(1, area.height - palette.offsetHeight);
   place.move(
    event.clientX > area.left + area.width / 2,
    (event.clientY - grabRef.current - area.top) / room,
   );
  },
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
   if (event.key === "ArrowLeft") place.move(false, place.top);
   else if (event.key === "ArrowRight") place.move(true, place.top);
   else if (event.key === "ArrowUp") place.move(place.atEnd, place.top - 0.1);
   else if (event.key === "ArrowDown") place.move(place.atEnd, place.top + 0.1);
   else return;
   event.preventDefault();
   event.stopPropagation();
  },
 };
}

/** The tablet's floating tool column: three ready pens, highlighter, eraser, undo and redo. */
export function NotePdfPalette({
 ink,
 canEdit,
 place,
}: {
 ink: PdfPageInk;
 canEdit: boolean;
 place: PalettePlace;
}) {
 const t = useTranslations("Notes.editor.pdf");
 const reader = useTranslations("Reader.pdf");
 const colorName = usePenColorName();
 const choice = useNotePdfToolChoice(ink);
 const paletteRef = useRef<HTMLDivElement>(null);
 const drag = usePaletteDrag(place, paletteRef);

 return (
  <Card
   ref={paletteRef}
   variant="elevated"
   padding="none"
   role="toolbar"
   aria-label={t("tools")}
   aria-orientation="vertical"
   className="no-scrollbar pointer-events-auto absolute flex max-h-full flex-col items-center gap-0.5 overflow-y-auto"
   style={{
    top: `${place.top * 100}%`,
    transform: `translateY(${-place.top * 100}%)`,
    [place.atEnd ? "insetInlineEnd" : "insetInlineStart"]: 0,
   }}
  >
   <Button
    type="button"
    variant="ghost"
    size="icon-xs"
    className="w-full shrink-0 cursor-grab touch-none"
    aria-label={t("movePalette")}
    title={t("movePalette")}
    {...drag}
   >
    <GripHorizontal />
   </Button>
   <ToolButton
    label={reader("pan")}
    pressed={ink.drawingTool === null}
    onPress={(button) => choice.chooseTool(button, null)}
   >
    <Hand />
   </ToolButton>
   {ink.pens.map((pen, index) => (
    <ToolButton
     // The three pens keep their places.
     key={index}
     label={t("readyPen", { number: index + 1, color: colorName(pen.color) })}
     pressed={ink.drawingTool === "pen" && ink.penIndex === index}
     disabled={!canEdit}
     onPress={(button) => choice.choosePen(button, index)}
    >
     <span className="grid justify-items-center gap-1.5">
      <Pen className="size-4" />
      <span
       aria-hidden="true"
       className="h-1.5 w-6 rounded-full border border-border-strong"
       style={{ backgroundColor: pen.color }}
      />
     </span>
    </ToolButton>
   ))}
   <InkActions ink={ink} canEdit={canEdit} choice={choice} />
   <NotePdfToolOptionsPopover ink={ink} choice={choice} side={place.atEnd ? "left" : "right"} />
  </Card>
 );
}

/** The phone's tool row under the pages, within thumb reach. */
export function NotePdfBottomBar({ ink, canEdit }: { ink: PdfPageInk; canEdit: boolean }) {
 const t = useTranslations("Notes.editor.pdf");
 const reader = useTranslations("Reader.pdf");
 const choice = useNotePdfToolChoice(ink);

 return (
  <div
   role="toolbar"
   aria-label={t("tools")}
   className="flex min-h-13 items-center justify-between gap-0.5 border-t border-border-subtle bg-background px-2 py-1"
  >
   <ToolButton
    label={reader("pan")}
    pressed={ink.drawingTool === null}
    onPress={(button) => choice.chooseTool(button, null)}
   >
    <Hand />
   </ToolButton>
   <ToolButton
    label={reader("pen")}
    pressed={ink.drawingTool === "pen"}
    disabled={!canEdit}
    onPress={(button) => choice.chooseTool(button, "pen")}
   >
    <Pen />
   </ToolButton>
   <ToolButton
    label={reader("penColor")}
    pressed={false}
    disabled={!canEdit}
    onPress={(button) => {
     ink.setDrawingTool("pen");
     choice.openOptions(button);
    }}
   >
    <InkSwatch color={ink.color} />
   </ToolButton>
   <InkActions ink={ink} canEdit={canEdit} choice={choice} />
   <NotePdfToolOptionsPopover ink={ink} choice={choice} side="top" />
  </div>
 );
}

/** Highlighter, eraser, undo and redo, the same on every touch layout. */
function InkActions({
 ink,
 canEdit,
 choice,
}: {
 ink: PdfPageInk;
 canEdit: boolean;
 choice: ReturnType<typeof useNotePdfToolChoice>;
}) {
 const reader = useTranslations("Reader.pdf");
 return (
  <>
   <ToolButton
    label={reader("highlighter")}
    pressed={ink.drawingTool === "highlighter"}
    disabled={!canEdit}
    onPress={(button) => choice.chooseTool(button, "highlighter")}
   >
    <Highlighter />
   </ToolButton>
   <ToolButton
    label={reader("eraser")}
    pressed={ink.drawingTool === "eraser"}
    disabled={!canEdit}
    onPress={(button) => choice.chooseTool(button, "eraser")}
   >
    <Eraser />
   </ToolButton>
   <Button
    type="button"
    size="icon"
    variant="ghost"
    className="shrink-0"
    aria-label={reader("undo")}
    disabled={!canEdit || ink.past.length === 0}
    onClick={ink.undo}
   >
    <Undo2 />
   </Button>
   <Button
    type="button"
    size="icon"
    variant="ghost"
    className="shrink-0"
    aria-label={reader("redo")}
    disabled={!canEdit || ink.future.length === 0}
    onClick={ink.redo}
   >
    <Redo2 />
   </Button>
  </>
 );
}

function ToolButton({
 label,
 pressed,
 disabled = false,
 onPress,
 children,
}: {
 label: string;
 pressed: boolean;
 disabled?: boolean;
 onPress: (button: HTMLElement) => void;
 children: ReactNode;
}) {
 return (
  <Button
   type="button"
   size="icon"
   variant={pressed ? "active" : "ghost"}
   className="shrink-0"
   aria-label={label}
   aria-pressed={pressed}
   disabled={disabled}
   onClick={(event) => onPress(event.currentTarget)}
  >
   {children}
  </Button>
 );
}
