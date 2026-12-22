"use client";

import { MobileMorePageView } from "@/components/layout/navigation/MobileMorePageView";
import { Sidebar } from "@/components/layout/navigation/Sidebar";
import { useHanziHomeCanEdit } from "@/features/hanzihome/hooks/useHanziHomeCanEdit";

/**
 * The shell only uses the content capability to list the management pages, which check it again on
 * the server. Reading it here keeps every page free of account data, so pages can be prerendered.
 */
export function HanziHomeSidebar() {
 return <Sidebar canManageContent={useHanziHomeCanEdit()} />;
}

export function HanziHomeMorePage() {
 return <MobileMorePageView canManageContent={useHanziHomeCanEdit()} />;
}
