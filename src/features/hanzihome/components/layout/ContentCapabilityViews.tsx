"use client";

import type { ReactNode } from "react";

import { MobileMorePageView } from "@/components/layout/navigation/MobileMorePageView";
import { Sidebar } from "@/components/layout/navigation/Sidebar";
import { useHanziHomeCanEdit } from "@/features/hanzihome/hooks/useHanziHomeCanEdit";

/**
 * The shell only uses the content capability to list the management pages, which check it again on
 * the server. Reading it here keeps every page free of account data, so pages can be prerendered.
 */
export function HanziHomeSidebar({ nowPlaying }: { nowPlaying: ReactNode }) {
 return <Sidebar canManageContent={useHanziHomeCanEdit()} nowPlaying={nowPlaying} />;
}

export function HanziHomeMorePage() {
 return <MobileMorePageView canManageContent={useHanziHomeCanEdit()} />;
}
