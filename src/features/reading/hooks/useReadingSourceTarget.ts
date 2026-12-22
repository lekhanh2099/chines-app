"use client";

import { useEffect, useMemo, useRef } from "react";
import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import {
 useReaderCommands,
 useReaderRegistry,
 useReaderSelector,
} from "@/features/reader/runtime/reader-context";
import { rememberReadingPlace } from "@/features/reader/runtime/reading-place";
import { useAddressQuery } from "@/hooks/useAddressQuery";
import { parseReaderSourceTarget } from "../model/reading-source-target";

// Source offsets, persisted marks and browser Text ranges all use UTF-16.
function textPointAt(root: HTMLElement, targetOffset: number) {
 const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
 let traversed = 0;
 let node = walker.nextNode();
 while (node) {
  if (node instanceof Text && !node.parentElement?.closest("rt, rp")) {
   if (targetOffset <= traversed + node.data.length) {
    return { node, offset: Math.max(0, targetOffset - traversed) };
   }
   traversed += node.data.length;
  }
  node = walker.nextNode();
 }
 return null;
}

export function useReadingSourceTarget(readerVisible: boolean) {
 const search = useAddressQuery();
 const target = useMemo(() => parseReaderSourceTarget(new URLSearchParams(search)), [search]);
 const commands = useReaderCommands();
 const registry = useReaderRegistry();
 const documentId = useReaderSelector((state) => state.content.id);
 const userId = useOptionalClientSession()?.userId;
 const activeId = useReaderSelector((state) => state.navigation.activeSegmentId);
 const positionSource = useReaderSelector((state) => state.navigation.positionSource);
 const positionKey = userId && documentId ? `reader:position:v1:${userId}:${documentId}` : "";
 const restored = useRef("");
 useEffect(() => {
  if (!readerVisible || !positionKey || restored.current === positionKey) return;
  restored.current = positionKey;
  if (positionSource !== "initial" || (target?.documentId === documentId && target.paragraphId))
   return;
  try {
   const saved = window.localStorage.getItem(positionKey);
   if (saved && saved !== activeId && registry.get(saved)) commands.selectSegment(saved);
  } catch {
   // Keep the initial selection when storage is unavailable.
  }
 }, [activeId, commands, documentId, positionKey, positionSource, readerVisible, registry, target]);
 useEffect(() => {
  if (!readerVisible || !positionKey || !activeId || positionSource === "initial") return;
  try {
   window.localStorage.setItem(positionKey, activeId);
   rememberReadingPlace({ documentId, segmentId: activeId });
  } catch {
   // Reading and playback remain available without persistence.
  }
 }, [activeId, documentId, positionKey, positionSource, readerVisible]);
 const applied = useRef("");
 useEffect(() => {
  if (!readerVisible || !target || target.documentId !== documentId || !target.paragraphId) return;
  const key = [
   documentId,
   target.source,
   target.paragraphId,
   target.startOffset ?? "",
   target.endOffset ?? "",
  ].join(":");
  if (applied.current === key) return;
  const element = registry.get(target.paragraphId);
  if (!element) return;
  commands.selectSegment(target.paragraphId);
  if (target.startOffset === undefined || target.endOffset === undefined) {
   applied.current = key;
   return;
  }
  const { startOffset, endOffset } = target;
  const frame = requestAnimationFrame(() => {
   const source = element.querySelector<HTMLElement>("[data-reader-source]");
   if (!source) return;
   const start = textPointAt(source, startOffset);
   const end = textPointAt(source, endOffset);
   const selection = window.getSelection();
   if (!start || !end || !selection) return;
   const range = document.createRange();
   range.setStart(start.node, start.offset);
   range.setEnd(end.node, end.offset);
   selection.removeAllRanges();
   selection.addRange(range);
   applied.current = key;
  });
  return () => cancelAnimationFrame(frame);
 }, [commands, documentId, readerVisible, registry, target]);
}
