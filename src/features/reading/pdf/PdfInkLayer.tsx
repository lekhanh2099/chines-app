"use client";

import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import { memo, useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import { pdfStrokePath, type PdfStroke } from "@/features/reading/pdf/pdf-annotations";
import type { usePdfPageInk } from "@/features/reading/pdf/usePdfPageInk";

type PdfPageInk = ReturnType<typeof usePdfPageInk>;

/**
 * Stroke overlay drawn over one PDF page; it fills the page box it is placed in.
 *
 * The global media reset (`svg { block-size: auto }`) is unlayered and beats
 * `size-full`, so the full height is set inline; otherwise the layer is a
 * width-sized square at the top of the page.
 */
export function PdfInkLayer({ ink, strokes }: { ink: PdfPageInk; strokes: readonly PdfStroke[] }) {
 const t = useTranslations("Reader.pdf");
 // With a tool active the layer takes every touch: iPad Safari applies
 // `touch-action` to Apple Pencil too, so native finger panning would make the
 // pencil scroll. The ink hook pans for fingers that do not draw.
 const capturesTouch = ink.drawingTool !== null;
 // Only an erase changes the finished strokes during a gesture; the stroke
 // being drawn repaints alone in `PdfLiveStroke`.
 const shown = useSelector(ink.liveInk, (state) => (state.active ? state.strokes : strokes));
 const layerRef = useRef<SVGSVGElement>(null);

 useLayoutEffect(() => {
  const layer = layerRef.current;
  if (!layer || !capturesTouch) return;
  // iPad Safari turns quick taps and presses into text selection (double or
  // triple tap selects the page, a long press shows the callout). Pointer
  // `preventDefault()` does not stop that; cancelling the touch does, and
  // pointer events still arrive.
  const cancelNativeGestures = (event: TouchEvent) => event.preventDefault();
  layer.addEventListener("touchstart", cancelNativeGestures, { passive: false });
  return () => layer.removeEventListener("touchstart", cancelNativeGestures);
 }, [capturesTouch]);

 return (
  <svg
   ref={layerRef}
   aria-label={t("annotationLayer")}
   className={cn(
    "pointer-events-none absolute inset-0 size-full select-none",
    capturesTouch && "pointer-events-auto cursor-crosshair",
   )}
   viewBox="0 0 1000 1000"
   preserveAspectRatio="none"
   role="img"
   data-touch-ink={capturesTouch ? "" : undefined}
   onContextMenu={(event) => event.preventDefault()}
   onPointerDown={ink.beginStroke}
   onPointerMove={ink.continueStroke}
   onPointerUp={ink.endStroke}
   onPointerCancel={ink.endStroke}
   style={{
    touchAction: capturesTouch ? "none" : "pan-x pan-y",
    blockSize: "100%",
    WebkitTouchCallout: "none",
    WebkitUserSelect: "none",
   }}
  >
   <PdfStrokes strokes={shown} />
   <PdfLiveStroke ink={ink} />
   <PdfEraserReach ink={ink} />
  </svg>
 );
}

/** The stroke under the pen, on its own so nothing else repaints while writing. */
function PdfLiveStroke({ ink }: { ink: PdfPageInk }) {
 const drawing = useSelector(ink.liveInk, (state) => state.drawing);
 const predicted = useSelector(ink.liveInk, (state) => state.predicted);
 return drawing.map((stroke) => (
  <PdfStrokePath
   key={stroke.id}
   stroke={predicted.length ? { ...stroke, points: [...stroke.points, ...predicted] } : stroke}
  />
 ));
}

/** The eraser's reach, round on screen in the stretched view box. */
function PdfEraserReach({ ink }: { ink: PdfPageInk }) {
 const { x, y, radius, aspect } = useSelector(ink.liveInk, (state) => state.eraser);
 if (radius <= 0) return null;
 return (
  <ellipse
   className="text-muted-foreground"
   cx={x * 1000}
   cy={y * 1000}
   rx={radius * 1000}
   ry={(radius * 1000) / aspect}
   fill="currentColor"
   fillOpacity={0.12}
   stroke="currentColor"
   strokeOpacity={0.6}
   strokeWidth={1}
   vectorEffect="non-scaling-stroke"
  />
 );
}

const PdfStrokes = memo(function PdfStrokes({ strokes }: { strokes: readonly PdfStroke[] }) {
 return strokes.map((stroke) => <PdfStrokePath key={stroke.id} stroke={stroke} />);
});

const PdfStrokePath = memo(function PdfStrokePath({ stroke }: { stroke: PdfStroke }) {
 return (
  <path
   d={pdfStrokePath(stroke)}
   fill="none"
   stroke={stroke.color}
   strokeLinecap="round"
   strokeLinejoin="round"
   strokeWidth={stroke.width}
   opacity={stroke.tool === "highlighter" ? 0.42 : 1}
  />
 );
});
