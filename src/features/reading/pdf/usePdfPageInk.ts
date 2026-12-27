"use client";

import { createStore } from "@tanstack/react-store";
import { useRef, useState, type PointerEvent } from "react";
import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

import {
 appendPdfStrokePoints,
 createPdfStroke,
 erasePdfStrokesAtPoint,
 type PdfDrawingTool,
 type PdfPoint,
 type PdfStroke,
} from "@/features/reading/pdf/pdf-annotations";
import type { usePdfAnnotations } from "@/features/reading/pdf/usePdfAnnotations";
import { createPdfInkPointerGate } from "@/features/reading/pdf/pdf-ink-pointer-gate";
import { createPdfPanMomentum } from "@/features/reading/pdf/pdf-pan-momentum";
import { pdfStrokesErasedByScribble } from "@/features/reading/pdf/pdf-scribble-erase";
import { normalizedPdfPoint } from "@/features/reading/pdf/pdf-viewer-utils";

type PdfEditorTool = PdfDrawingTool | "eraser";

export const PEN_COLORS = ["#ef4444", "#2563eb", "#16a34a", "#f59e0b", "#111827"];

type PdfAnnotations = ReturnType<typeof usePdfAnnotations>;

/** Holding the pen this long without moving opens the quick-action menu (0 turns it off)… */
const DEFAULT_QUICK_ACTIONS_HOLD_MS = 2000;
/** …as long as it stays within this many pixels of where it pressed. */
const QUICK_ACTIONS_SLOP_PX = 6;

/** A finger must travel this far before it pans, so a palm settling does not scroll. */
const PAN_SLOP_PX = 8;

/** Four decimals of the page is well under a pixel even zoomed in, and keeps saved ink small. */
const roundedPdfPoint = (point: PdfPoint): PdfPoint => ({
 x: Math.round(point.x * 10_000) / 10_000,
 y: Math.round(point.y * 10_000) / 10_000,
});

/**
 * What the ink layer shows while a gesture is in progress: the finished strokes
 * under it, the stroke being drawn (none or one) with the points the browser
 * predicts next (shown only, never kept), the eraser's reach (radius 0 when
 * hidden, in page widths) and the quick-action menu opened by holding the pen
 * still.
 */
type LiveInk = {
 active: boolean;
 strokes: PdfStroke[];
 drawing: PdfStroke[];
 predicted: PdfPoint[];
 eraser: { x: number; y: number; radius: number; aspect: number };
 menu: { open: boolean; x: number; y: number };
};

const createLiveInkStore = () => {
 const idle: LiveInk = {
  active: false,
  strokes: [],
  drawing: [],
  predicted: [],
  eraser: { x: 0, y: 0, radius: 0, aspect: 1 },
  menu: { open: false, x: 0, y: 0 },
 };
 return createStore(idle);
};

/** A remembered on/off ink preference; storage is a convenience, so failures fall back. */
function useStoredSwitch(key: string, fallback: boolean) {
 const config = { key, version: 1, schema: z.boolean(), fallback };
 const [value, setValue] = useState(() => readVersionedStorage(getBrowserStorage(), config));
 const update = (next: boolean) => {
  setValue(next);
  writeVersionedStorage(getBrowserStorage(), config, next);
 };
 return { value, update };
}

/** How long holding the pen still opens the quick-action menu, remembered (0 turns it off). */
function useStoredHold() {
 const config = {
  key: "hanzihome-pdf-quick-actions-hold",
  version: 1,
  schema: z.number().int().min(0).max(10_000),
  fallback: DEFAULT_QUICK_ACTIONS_HOLD_MS,
 };
 const [value, setValue] = useState(() => readVersionedStorage(getBrowserStorage(), config));
 const update = (next: number) => {
  setValue(next);
  writeVersionedStorage(getBrowserStorage(), config, next);
 };
 return { value, update };
}

const PEN_WIDTH = 4;
const pensSchema = z
 .array(z.object({ color: z.string().min(1), width: z.number().min(1).max(12) }))
 .length(3);
const pensStorage = {
 key: "hanzihome-pdf-pens",
 version: 1,
 schema: pensSchema,
 fallback: ["#2563eb", "#ef4444", "#111827"].map((color) => ({ color, width: PEN_WIDTH })),
};

/** The three ready pens, remembered; the colour and width in use are the active pen's. */
function usePens() {
 const [pens, setPens] = useState(() => readVersionedStorage(getBrowserStorage(), pensStorage));
 const [penIndex, setPenIndex] = useState(0);
 const pen = pens[penIndex] ?? { color: "#2563eb", width: PEN_WIDTH };
 const editPen = (change: Partial<typeof pen>) => {
  const next = pens.map((item, index) => (index === penIndex ? { ...item, ...change } : item));
  setPens(next);
  writeVersionedStorage(getBrowserStorage(), pensStorage, next);
 };
 return { pens, penIndex, setPenIndex, pen, editPen };
}

/** Owns the ink tool choice (tool, pens, widths); it can outlive a single page. */
export function usePdfInkTools({ fingerInk = false }: { fingerInk?: boolean } = {}) {
 const [drawingTool, setDrawingToolState] = useState<PdfEditorTool | null>(null);
 // The tool picked before the eraser, which the eraser hands back to.
 const toolBeforeEraserRef = useRef<typeof drawingTool>(null);
 const setDrawingTool = (tool: typeof drawingTool) => {
  if (tool === "eraser" && drawingTool !== "eraser") toolBeforeEraserRef.current = drawingTool;
  setDrawingToolState(tool);
 };
 // Scribbling back and forth over ink with the pen erases it.
 const { value: scribbleErase, update: setScribbleErase } = useStoredSwitch(
  "hanzihome-pdf-scribble-erase",
  true,
 );
 // After an erase stroke, go back to the tool used before the eraser.
 const { value: eraserReturns, update: setEraserReturns } = useStoredSwitch(
  "hanzihome-pdf-eraser-returns",
  false,
 );
 const { value: quickActionsHoldMs, update: setQuickActionsHoldMs } = useStoredHold();
 const finishEraseStroke = () => {
  if (eraserReturns) setDrawingToolState(toolBeforeEraserRef.current);
 };
 // Remembered, so on a device with a pen a palm never draws again.
 const { value: touchInk, update: setTouchInk } = useStoredSwitch(
  "hanzihome-pdf-finger-ink",
  fingerInk,
 );
 const { value: penSeen, update: setPenSeen } = useStoredSwitch("hanzihome-pdf-pen-seen", false);
 const { pens, penIndex, setPenIndex, pen, editPen } = usePens();
 const [highlighterWidth, setHighlighterWidth] = useState(PEN_WIDTH);
 const highlighting = drawingTool === "highlighter";
 const setColor = (color: string) => editPen({ color });
 const setWidth = (width: number) =>
  highlighting ? setHighlighterWidth(width) : editPen({ width });
 const choosePen = (index: number) => {
  setPenIndex(index);
  setDrawingTool("pen");
 };
 /** Write in this colour: with the ready pen that has it, else by recolouring the active pen. */
 const writeInColor = (color: string) => {
  const ready = pens.findIndex((item) => item.color === color);
  if (ready < 0) setColor(color);
  choosePen(ready < 0 ? penIndex : ready);
 };
 const [eraserSize, setEraserSize] = useState(24);
 // The first stylus stroke switches finger ink off once, so a resting palm
 // cannot draw; turning it back on afterwards is the reader's choice.
 const preferPenInk = () => {
  if (penSeen) return;
  setPenSeen(true);
  setTouchInk(false);
 };

 return {
  drawingTool,
  setDrawingTool,
  touchInk,
  setTouchInk,
  preferPenInk,
  scribbleErase,
  setScribbleErase,
  eraserReturns,
  setEraserReturns,
  finishEraseStroke,
  quickActionsHoldMs,
  setQuickActionsHoldMs,
  pens,
  penIndex,
  choosePen,
  writeInColor,
  color: pen.color,
  setColor,
  width: highlighting ? highlighterWidth : pen.width,
  setWidth,
  eraserSize,
  setEraserSize,
 };
}

/** Owns the undo/redo history and pointer drawing for one PDF page. */
export function usePdfPageInk({
 strokes,
 replaceStrokes,
 canEdit,
 tools,
}: {
 strokes: PdfAnnotations["strokes"];
 replaceStrokes: PdfAnnotations["replaceStrokes"];
 canEdit: PdfAnnotations["canEdit"];
 tools: ReturnType<typeof usePdfInkTools>;
}) {
 const activeStrokeRef = useRef("");
 const [pointerGate] = useState(createPdfInkPointerGate);
 const strokesBeforeRef = useRef<PdfStroke[]>([]);
 // The finished strokes of the gesture in progress. Pointer events can arrive
 // faster than React re-renders, so each move builds on this, not on the
 // `strokes` captured by the last render.
 const gestureStrokesRef = useRef<PdfStroke[]>([]);
 // What the ink layer shows while a gesture is in progress. Only the layer
 // subscribes, so a pencil move repaints the strokes and nothing else; the
 // page's annotations (and their device outbox write) change once, when the
 // gesture ends.
 const [liveInk] = useState(createLiveInkStore);
 const replaceGestureStrokes = (next: PdfStroke[]) => {
  gestureStrokesRef.current = next;
  liveInk.setState((state) => ({ ...state, active: true, strokes: next }));
 };
 const endLiveInk = () =>
  liveInk.setState((state) => ({
   ...state,
   active: false,
   strokes: [],
   drawing: [],
   predicted: [],
   eraser: { x: 0, y: 0, radius: 0, aspect: 1 },
  }));
 /** Only the stroke being drawn changes, so the ink already on the page is not repainted. */
 const showDrawing = (stroke: PdfStroke, predicted: PdfPoint[]) =>
  liveInk.setState((state) => ({ ...state, drawing: [stroke], predicted }));
 const showEraser = (point: PdfPoint, reach: { radius: number; aspect: number }) =>
  liveInk.setState((state) => ({ ...state, eraser: { x: point.x, y: point.y, ...reach } }));
 const closeQuickActions = () =>
  liveInk.setState((state) => ({ ...state, menu: { ...state.menu, open: false } }));
 /** Saves the gesture's strokes once; a gesture that changed nothing leaves no undo step. */
 const commitGesture = () => {
  if (!liveInk.state.active) return;
  const next = gestureStrokesRef.current;
  if (next === strokesBeforeRef.current) setPast((current) => current.slice(0, -1));
  else replaceStrokes(next);
  endLiveInk();
 };
 const { drawingTool, touchInk, color, width, eraserSize } = tools;
 const [past, setPast] = useState<PdfStroke[][]>([]);
 const [future, setFuture] = useState<PdfStroke[][]>([]);

 const resetHistory = () => {
  setPast([]);
  setFuture([]);
  activeStrokeRef.current = "";
 };
 const checkpoint = (base: PdfStroke[] = strokes) => {
  setPast((current) => [...current, base]);
  setFuture([]);
 };
 const undo = () => {
  const previous = past.at(-1);
  if (!previous) return;
  setPast((current) => current.slice(0, -1));
  setFuture((current) => [strokes, ...current]);
  replaceStrokes(previous);
 };
 const redo = () => {
  const next = future[0];
  if (!next) return;
  setFuture((current) => current.slice(1));
  setPast((current) => [...current, strokes]);
  replaceStrokes(next);
 };
 const clear = () => {
  if (!strokes.length) return;
  checkpoint();
  replaceStrokes([]);
 };
 const pointFromEvent = (event: PointerEvent<SVGSVGElement>) =>
  roundedPdfPoint(
   normalizedPdfPoint(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect()),
  );
 /**
  * Every sample since the last move: Apple Pencil reports up to 240 per
  * second but moves arrive once per frame, and the skipped samples are what
  * keeps a fast curve round.
  */
 const pointsFromMove = (event: PointerEvent<SVGSVGElement>) => {
  const rect = event.currentTarget.getBoundingClientRect();
  const native = event.nativeEvent;
  const samples = "getCoalescedEvents" in native ? native.getCoalescedEvents() : [];
  const toPagePoint = (sample: typeof native) =>
   roundedPdfPoint(normalizedPdfPoint(sample.clientX, sample.clientY, rect));
  // Where the pen is heading: drawn ahead of it to hide the display's delay.
  const ahead =
   event.pointerType === "pen" && "getPredictedEvents" in native ? native.getPredictedEvents() : [];
  return {
   points: (samples.length ? samples : [native]).map(toPagePoint),
   predicted: ahead.map(toPagePoint),
  };
 };
 /** About one screen pixel on the page as rendered, so zooming in keeps detail. */
 const minPointDistance = (event: PointerEvent<SVGSVGElement>) =>
  1 / Math.max(1, event.currentTarget.getBoundingClientRect().width);
 /**
  * The eraser's reach in page widths: its size is a diameter in screen
  * pixels, so it erases the same area on screen at any zoom.
  */
 const eraserReach = (event: PointerEvent<SVGSVGElement>) => {
  const page = event.currentTarget.getBoundingClientRect();
  return {
   radius: eraserSize / 2 / Math.max(1, page.width),
   aspect: page.width > 0 ? page.height / page.width : 1,
  };
 };
 // Holding the pen still opens the quick-action menu where it presses.
 const holdTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
 const holdStartRef = useRef({ x: 0, y: 0, pointerId: -1 });
 const cancelHold = () => {
  clearTimeout(holdTimerRef.current);
  holdStartRef.current = { x: 0, y: 0, pointerId: -1 };
 };
 const openQuickActions = (at: PdfPoint) => {
  holdStartRef.current = { x: 0, y: 0, pointerId: -1 };
  // The press was for the menu, not ink: take back what it drew or erased.
  if (activeStrokeRef.current) {
   setPast((current) => current.slice(0, -1));
   gestureStrokesRef.current = strokesBeforeRef.current;
   endLiveInk();
   activeStrokeRef.current = "";
  }
  liveInk.setState((state) => ({ ...state, menu: { open: true, x: at.x, y: at.y } }));
 };
 // Where the panning finger last was, and whether it has moved far enough to
 // count as a pan rather than a palm settling on the screen.
 const panRef = useRef({ x: 0, y: 0, started: false });
 const [panMomentum] = useState(createPdfPanMomentum);
 const beginStroke = (event: PointerEvent<SVGSVGElement>) => {
  panMomentum.stop();
  const { draws, pans, discardActive, penArrived } = pointerGate.down(event, {
   canInk: canEdit && drawingTool !== null,
   touchInk,
  });
  if (penArrived) tools.preferPenInk();
  if (pans) panRef.current = { x: event.clientX, y: event.clientY, started: false };
  if (discardActive && activeStrokeRef.current) {
   // The touch stroke in progress was a resting palm or the first finger of
   // a pinch: take it back.
   setPast((current) => current.slice(0, -1));
   gestureStrokesRef.current = strokesBeforeRef.current;
   endLiveInk();
   activeStrokeRef.current = "";
  }
  if (!draws) return;
  event.preventDefault();
  // Touch and pen are captured by the browser; a mouse is not, and without
  // this a button released outside the page would leave its stroke running.
  if (event.pointerType === "mouse") event.currentTarget.setPointerCapture(event.pointerId);
  // A press on the page must not start (or keep) a native text selection.
  window.getSelection()?.removeAllRanges();
  // While the quick-action menu is open, a press elsewhere only closes it.
  if (liveInk.state.menu.open) {
   closeQuickActions();
   return;
  }
  const base = discardActive ? strokesBeforeRef.current : strokes;
  strokesBeforeRef.current = base;
  gestureStrokesRef.current = base;
  checkpoint(base);
  const point = pointFromEvent(event);
  cancelHold();
  holdStartRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  if (tools.quickActionsHoldMs > 0) {
   holdTimerRef.current = setTimeout(() => openQuickActions(point), tools.quickActionsHoldMs);
  }
  const tool = drawingTool;
  if (tool === "eraser") {
   activeStrokeRef.current = "eraser";
   const { radius, aspect } = eraserReach(event);
   const remaining = erasePdfStrokesAtPoint(base, point, radius, aspect);
   replaceGestureStrokes(remaining.length === base.length ? base : remaining);
   showEraser(point, { radius, aspect });
   return;
  }
  if (tool === null) return;
  const strokeWidth = tool === "highlighter" ? Math.max(12, width * 4) : width;
  const stroke = createPdfStroke(
   tool,
   tool === "highlighter" ? "#facc15" : color,
   strokeWidth,
   point,
  );
  replaceGestureStrokes(base);
  showDrawing(stroke, []);
  activeStrokeRef.current = stroke.id;
 };
 const panPage = (event: PointerEvent<SVGSVGElement>) => {
  const pan = panRef.current;
  const dx = event.clientX - pan.x;
  const dy = event.clientY - pan.y;
  if (!pan.started && Math.hypot(dx, dy) < PAN_SLOP_PX) return;
  panRef.current = { x: event.clientX, y: event.clientY, started: true };
  const scrollArea = event.currentTarget.closest("[data-pdf-scroll]");
  if (!scrollArea) return;
  scrollArea.scrollBy(-dx, -dy);
  panMomentum.track(scrollArea, { x: event.clientX, y: event.clientY, time: event.timeStamp });
 };
 const continueStroke = (event: PointerEvent<SVGSVGElement>) => {
  pointerGate.track(event);
  if (pointerGate.pans(event)) {
   panPage(event);
   return;
  }
  const hold = holdStartRef.current;
  if (
   hold.pointerId === event.pointerId &&
   Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > QUICK_ACTIONS_SLOP_PX
  ) {
   cancelHold();
  }
  if (!pointerGate.inks(event) || !activeStrokeRef.current) return;
  event.preventDefault();
  const { points, predicted } = pointsFromMove(event);
  const current = gestureStrokesRef.current;
  if (activeStrokeRef.current === "eraser") {
   const { radius, aspect } = eraserReach(event);
   const remaining = points.reduce<PdfStroke[]>(
    (left, point) => erasePdfStrokesAtPoint(left, point, radius, aspect),
    current,
   );
   if (remaining.length !== current.length) replaceGestureStrokes(remaining);
   const last = points.at(-1);
   if (last) showEraser(last, { radius, aspect });
   return;
  }
  const [drawing] = liveInk.state.drawing;
  if (!drawing) return;
  showDrawing(appendPdfStrokePoints(drawing, points, minPointDistance(event)), predicted);
 };
 /** Scribble to erase: a pen scribble over ink removes that ink and itself. */
 const eraseScribbledInk = (strokeId: string) => {
  if (!tools.scribbleErase) return;
  const current = gestureStrokesRef.current;
  const scribble = current.find((stroke) => stroke.id === strokeId);
  if (!scribble) return;
  const erased = new Set(pdfStrokesErasedByScribble(current, scribble));
  if (!erased.size) return;
  erased.add(strokeId);
  replaceGestureStrokes(current.filter((stroke) => !erased.has(stroke.id)));
 };
 const endStroke = (event: PointerEvent<SVGSVGElement>) => {
  if (holdStartRef.current.pointerId === event.pointerId) cancelHold();
  // A palm lifting mid-stroke must not end the pen's stroke.
  const endsInk = pointerGate.inks(event);
  if (pointerGate.pans(event) && panRef.current.started && event.type === "pointerup") {
   panMomentum.release(event.timeStamp);
  }
  const { tapFingers } = pointerGate.up(event);
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
   event.currentTarget.releasePointerCapture(event.pointerId);
  }
  // Two-finger tap undoes, three-finger tap redoes (as in GoodNotes).
  if (tapFingers === 2) undo();
  if (tapFingers === 3) redo();
  if (!endsInk) return;
  const finished = activeStrokeRef.current;
  activeStrokeRef.current = "";
  const [drawn] = liveInk.state.drawing;
  if (drawn) {
   replaceGestureStrokes([...gestureStrokesRef.current, drawn]);
   // A deliberate lift may be a scribble; a cancelled stroke (the system took
   // the touch) is kept as written.
   if (event.type === "pointerup") eraseScribbledInk(finished);
  }
  commitGesture();
  if (finished === "eraser") tools.finishEraseStroke();
 };

 return {
  ...tools,
  liveInk,
  closeQuickActions,
  past,
  future,
  resetHistory,
  undo,
  redo,
  clear,
  beginStroke,
  continueStroke,
  endStroke,
 };
}
