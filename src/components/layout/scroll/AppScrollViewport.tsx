"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Suspense, useCallback, useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";

import { updateAppScrollState } from "./app-scroll-state";

type AppScrollViewportProps = {
 children: ReactNode;
 className?: string;
};

/** Kept apart because reading the query would leave the route content out of prerendered pages. */
function PageChangeEffect({ onPageChange }: { onPageChange: () => void }) {
 const pathname = usePathname();
 const page = useSearchParams().get("page");
 const openedPage = useRef({ pathname, page });

 useLayoutEffect(() => {
  if (openedPage.current.pathname === pathname && openedPage.current.page === page) return;
  openedPage.current = { pathname, page };
  onPageChange();
 }, [onPageChange, page, pathname]);

 return null;
}

/**
 * The single application-level vertical scroll viewport.
 *
 * Ported from the Hanzi Studio shell contract. Global navigation remains
 * outside this component. Routes, sticky rails, keyboard navigation and
 * section navigation therefore share one DOM scroll owner.
 */
export function AppScrollViewport({ children, className }: AppScrollViewportProps) {
 const viewportRef = useRef<HTMLElement>(null);

 const returnToTop = useCallback(() => {
  const viewport = viewportRef.current;
  if (viewport === null) return;

  viewport.scrollTo({ behavior: "auto", left: 0, top: 0 });
  updateAppScrollState(viewport);
 }, []);

 useLayoutEffect(() => {
  const viewport = viewportRef.current;
  if (viewport === null) return undefined;

  let animationFrameId: number | null = null;
  const handleScroll = () => {
   if (animationFrameId !== null) return;
   animationFrameId = window.requestAnimationFrame(() => {
    updateAppScrollState(viewport);
    animationFrameId = null;
   });
  };

  viewport.addEventListener("scroll", handleScroll, { passive: true });
  return () => {
   viewport.removeEventListener("scroll", handleScroll);
   if (animationFrameId !== null) window.cancelAnimationFrame(animationFrameId);
  };
 }, []);

 return (
  <>
   <main
    id="main-content"
    className={cn(
     "relative min-h-0 min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain",
     className,
    )}
    data-app-scroll-container=""
    data-app-scroll-viewport=""
    data-scroll-state="top"
    ref={viewportRef}
   >
    <div className="h-full min-h-full min-w-0" data-app-route-content="">
     {children}
    </div>
   </main>
   <Suspense fallback={null}>
    <PageChangeEffect onPageChange={returnToTop} />
   </Suspense>
  </>
 );
}
