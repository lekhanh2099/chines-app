"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import type { Nullable } from "./components/HtmlArtifactEditor";
import { updateHtmlArtifactRuntimeState } from "./html-artifact-api";
import type { HtmlArtifactRuntimeState } from "./html-artifact.schema";
import { useUpdateHtmlArtifactRuntimeStateMutation } from "./useHtmlArtifacts";

const runtimeStateSaveDelayMs = 800;
/** Browsers drop keepalive requests whose body is larger than this. */
const keepaliveBodyLimitBytes = 60_000;

export const RuntimeSyncStatusSchema = z.enum(["idle", "pending", "saving", "saved", "error"]);
export type RuntimeSyncStatus = z.infer<typeof RuntimeSyncStatusSchema>;

export type RuntimeSyncState = {
 status: RuntimeSyncStatus;
 syncedAt: Nullable<Date>;
};

const idleSyncState: RuntimeSyncState = { status: "idle", syncedAt: null };

/**
 * Saves what a file's page writes to its storage, per file. A write waits briefly so a
 * burst of writes becomes one request; switching files, leaving the page or hiding the
 * tab sends what is still waiting at once, so no write is lost.
 */
export function useHtmlArtifactRuntimeStateSave(selectedArtifactId: Nullable<string>) {
 const { mutateAsync } = useUpdateHtmlArtifactRuntimeStateMutation();
 const pendingRef = useRef(new Map<string, HtmlArtifactRuntimeState>());
 const timerRef = useRef<Nullable<number>>(null);
 const [syncByArtifact, setSyncByArtifact] = useState<Record<string, RuntimeSyncState>>({});

 const setSync = useCallback((artifactId: string, next: RuntimeSyncState) => {
  setSyncByArtifact((current) => ({ ...current, [artifactId]: next }));
 }, []);

 const flush = useCallback(() => {
  if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  timerRef.current = null;
  const pending = Array.from(pendingRef.current.entries());
  pendingRef.current.clear();

  for (const [artifactId, state] of pending) {
   setSync(artifactId, { status: "saving", syncedAt: null });
   void mutateAsync({ artifactId, input: { state } })
    .then(() => {
     if (!pendingRef.current.has(artifactId)) {
      setSync(artifactId, { status: "saved", syncedAt: new Date() });
     }
    })
    .catch(() => {
     // Keep the state so the next write or a retry sends it again.
     if (!pendingRef.current.has(artifactId)) pendingRef.current.set(artifactId, state);
     setSync(artifactId, { status: "error", syncedAt: null });
    });
  }
 }, [mutateAsync, setSync]);

 const queueRuntimeStateSave = useCallback(
  (artifactId: string, state: HtmlArtifactRuntimeState) => {
   pendingRef.current.set(artifactId, state);
   setSync(artifactId, { status: "pending", syncedAt: null });
   if (timerRef.current !== null) window.clearTimeout(timerRef.current);
   timerRef.current = window.setTimeout(flush, runtimeStateSaveDelayMs);
  },
  [flush, setSync],
 );

 // Opening another file sends the previous file's waiting write right away.
 useEffect(() => flush, [selectedArtifactId, flush]);

 useEffect(() => {
  const sendBeforeLeaving = () => {
   if (timerRef.current !== null) window.clearTimeout(timerRef.current);
   timerRef.current = null;
   const pending = Array.from(pendingRef.current.entries());
   pendingRef.current.clear();
   for (const [artifactId, state] of pending) {
    const body = JSON.stringify({ state });
    void updateHtmlArtifactRuntimeState({
     artifactId,
     input: { state },
     keepalive: new Blob([body]).size <= keepaliveBodyLimitBytes,
    })
     .then(() => setSync(artifactId, { status: "saved", syncedAt: new Date() }))
     .catch(() => setSync(artifactId, { status: "error", syncedAt: null }));
   }
  };
  const sendWhenHidden = () => {
   if (document.visibilityState === "hidden") sendBeforeLeaving();
  };
  window.addEventListener("pagehide", sendBeforeLeaving);
  document.addEventListener("visibilitychange", sendWhenHidden);
  return () => {
   window.removeEventListener("pagehide", sendBeforeLeaving);
   document.removeEventListener("visibilitychange", sendWhenHidden);
  };
 }, [setSync]);

 /** Clears a file's saved progress everywhere, dropping any write still waiting. */
 const resetRuntimeState = useCallback(
  async (artifactId: string) => {
   pendingRef.current.delete(artifactId);
   setSync(artifactId, { status: "saving", syncedAt: null });
   try {
    await mutateAsync({ artifactId, input: { state: {} } });
    setSync(artifactId, { status: "saved", syncedAt: new Date() });
   } catch (error) {
    setSync(artifactId, { status: "error", syncedAt: null });
    throw error;
   }
  },
  [mutateAsync, setSync],
 );

 const syncState = selectedArtifactId
  ? (syncByArtifact[selectedArtifactId] ?? idleSyncState)
  : idleSyncState;

 return {
  queueRuntimeStateSave,
  resetRuntimeState,
  retryRuntimeStateSave: flush,
  syncState,
 };
}
