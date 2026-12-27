"use client";

import {
 useCallback,
 useEffect,
 useRef,
 useState,
 type ComponentProps,
 type KeyboardEvent,
 type ReactNode,
 type RefCallback,
} from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { EmptyState } from "@/components/patterns/empty-state";
import { cn } from "@/lib/utils";
import { pdfPageInlineSize } from "@/features/reading/pdf/pdf-viewer-utils";
import { usePdfInkTools } from "@/features/reading/pdf/usePdfPageInk";
import { usePdfPageViewport } from "@/features/reading/pdf/usePdfPageViewport";
import type { NotePdfAttachment } from "@/services/notes/note-pdf.service";
import { useNoteLayout } from "@/features/notes/hooks/useNoteLayout";
import {
 markPdfOpened,
 readLastPdfPage,
 writeLastPdfPage,
} from "@/features/notes/local/note-pdf-progress";
import { useNotePdfPalettePlace } from "./NotePdfPalette";
import { NotePdfPageNavigator } from "./NotePdfToolbar";
import { DEFAULT_PDF_PAGE_ASPECT } from "./NotePdfPageCanvas";
import { NotePdfPage } from "./NotePdfPage";
import { NotePdfThumbnails } from "./NotePdfThumbnails";
import { useNotePdfDocument } from "./useNotePdfDocument";
import type { PdfDocument } from "./pdfjs-loader";

type PageProps = ComponentProps<typeof NotePdfPage>;
type CommandProps = PageProps["commandProps"];

/** An element that the current page fills with its controls. */
function useSlot() {
 const [element, setElement] = useState<HTMLElement>();
 const ref: RefCallback<HTMLDivElement> = useCallback((next) => setElement(next ?? undefined), []);
 return { element, ref };
}

/** The last page starting at or above `y` on screen; pages are in order, so few are measured. */
function lastPageAbove(slots: NodeListOf<HTMLElement>, y: number) {
 let page = 1;
 let low = 0;
 let high = slots.length - 1;
 while (low <= high) {
  const middle = (low + high) >> 1;
  const slot = slots[middle];
  if (slot && slot.getBoundingClientRect().top <= y) {
   page = middle + 1;
   low = middle + 1;
  } else high = middle - 1;
 }
 return page;
}

/**
 * A page's place in the vertical list. Its canvas, ink and annotation query
 * exist only while it is near the viewport (or current), so a 200-page PDF
 * keeps a handful of pages alive on an iPad.
 */
function NotePdfPageSlot({
 pageNumber,
 aspectRatio,
 root,
 isCurrent,
 widthStyle,
 fitToContainer,
 renderPage,
}: {
 pageNumber: number;
 aspectRatio: number;
 root: HTMLElement;
 isCurrent: boolean;
 widthStyle: string;
 fitToContainer: boolean;
 renderPage: () => ReactNode;
}) {
 const slotRef = useRef<HTMLDivElement>(null);
 const [near, setNear] = useState(false);

 useEffect(() => {
  const slot = slotRef.current;
  if (!slot) return;
  const observer = new IntersectionObserver(([entry]) => setNear(Boolean(entry?.isIntersecting)), {
   root,
   rootMargin: "150% 0px",
  });
  observer.observe(slot);
  return () => observer.disconnect();
 }, [root]);

 return (
  <div
   ref={slotRef}
   data-pdf-page={pageNumber}
   className={cn(
    "relative min-w-[18.75rem] bg-surface shadow-xs",
    fitToContainer ? "w-full max-w-[60rem]" : "max-w-none",
   )}
   style={{
    inlineSize: fitToContainer ? undefined : widthStyle,
    aspectRatio: near || isCurrent ? undefined : aspectRatio,
   }}
  >
   {near || isCurrent ? renderPage() : null}
  </div>
 );
}

/**
 * A note's PDF: pages in one vertical scroll (GoodNotes "Vertical"), a page
 * thumbnail sidebar, and the ink tools shared by every page.
 */
export function NotePdfViewer({
 attachment,
 renderHeader,
 onReplace,
 onRemove,
}: {
 attachment: NotePdfAttachment;
 renderHeader: CommandProps["renderHeader"];
 onReplace: () => void;
 onRemove: () => void;
}) {
 const t = useTranslations("Notes.editor.pdf");
 const common = useTranslations("Common");
 const { document, failed, retry } = useNotePdfDocument(attachment);
 // Without an Apple Pencil the finger is the pen; two fingers scroll and zoom.
 const tools = usePdfInkTools({ fingerInk: true });
 const viewport = usePdfPageViewport({ expandInPage: true });
 const { viewerRef, scrollAreaRef, zoom, fitToContainer, isFullscreen } = viewport;
 const { isDesktop, isPhone } = useNoteLayout();
 const isTablet = !isDesktop && !isPhone;
 const palettePlace = useNotePdfPalettePlace();
 const { element: row, ref: rowRef } = useSlot();
 const { element: cover, ref: coverRef } = useSlot();
 const { element: overlay, ref: overlayRef } = useSlot();
 const { element: bottom, ref: bottomRef } = useSlot();
 const slots = row && cover && overlay && bottom ? { row, cover, overlay, bottom } : undefined;
 const [scrollArea, setScrollArea] = useState<HTMLDivElement>();
 const scrollRef: RefCallback<HTMLDivElement> = useCallback(
  (element) => {
   scrollAreaRef(element);
   setScrollArea(element ?? undefined);
  },
  [scrollAreaRef],
 );
 const [sidebarOpen, setSidebarOpen] = useState(false);
 const [currentPage, setCurrentPage] = useState(() =>
  readLastPdfPage(attachment.id, attachment.page_count),
 );
 const pageCount = document?.numPages ?? attachment.page_count;

 useEffect(() => writeLastPdfPage(attachment.id, currentPage), [attachment.id, currentPage]);
 useEffect(() => markPdfOpened(attachment.id), [attachment.id]);

 const goToPage = useCallback(
  (next: number) => {
   const page = Math.min(pageCount, Math.max(1, Math.round(next)));
   const slot = scrollArea?.querySelector<HTMLElement>(`[data-pdf-page="${page}"]`);
   if (scrollArea && slot) scrollArea.scrollTo({ top: slot.offsetTop - 16 });
   setCurrentPage(page);
  },
  [pageCount, scrollArea],
 );

 // The current page is the one crossing the upper third of the scroll area.
 useEffect(() => {
  if (!scrollArea || !document) return;
  let frame = 0;
  const track = () => {
   if (frame) return;
   frame = window.requestAnimationFrame(() => {
    frame = 0;
    const probe = scrollArea.getBoundingClientRect().top + scrollArea.clientHeight / 3;
    const slots = scrollArea.querySelectorAll<HTMLElement>("[data-pdf-page]");
    setCurrentPage(lastPageAbove(slots, probe));
   });
  };
  scrollArea.addEventListener("scroll", track, { passive: true });
  return () => {
   scrollArea.removeEventListener("scroll", track);
   window.cancelAnimationFrame(frame);
  };
 }, [document, scrollArea]);

 // Reopen at the page read last time, once the pages are laid out.
 const restoredRef = useRef(false);
 useEffect(() => {
  if (restoredRef.current || !document || !scrollArea) return;
  restoredRef.current = true;
  const page = readLastPdfPage(attachment.id, document.numPages);
  if (page > 1) window.requestAnimationFrame(() => goToPage(page));
 }, [attachment.id, document, goToPage, scrollArea]);

 const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
  if (event.target instanceof HTMLInputElement) return;
  if (event.key === "ArrowLeft" || event.key === "PageUp") goToPage(currentPage - 1);
  if (event.key === "ArrowRight" || event.key === "PageDown") goToPage(currentPage + 1);
 };

 return (
  <section
   ref={viewerRef}
   aria-label={attachment.file_name}
   className={cn(
    "flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-surface",
    // Expanded: cover the app header and toolbars inside the browser window.
    isFullscreen && "fixed inset-0 z-120 h-dvh w-dvw",
   )}
   onKeyDown={handleKeyDown}
  >
   <div
    className={cn(
     "flex shrink-0 items-center border-b border-border-subtle bg-background",
     isDesktop || isFullscreen ? "min-h-12" : "hidden",
    )}
   >
    <div ref={rowRef} className="min-w-0 flex-1" />
    <div
     ref={coverRef}
     className={cn("flex shrink-0 items-center gap-0.5 px-1", !isFullscreen && "hidden")}
    />
   </div>

   {failed ? (
    <div className="grid flex-1 place-content-center p-4">
     {renderHeader()}
     <EmptyState
      surface="card"
      title={t("loadError")}
      description={t("loadErrorDescription")}
      actions={
       <Button type="button" variant="outline" onClick={retry}>
        {common("actions.retry")}
       </Button>
      }
     />
    </div>
   ) : (
    <div className="relative flex min-h-0 flex-1">
     {sidebarOpen && document ? (
      <div className="absolute inset-y-0 start-0 z-30 flex w-48 shadow-lg md:static md:shadow-none">
       <NotePdfThumbnails
        document={document}
        aspectRatio={DEFAULT_PDF_PAGE_ASPECT}
        currentPage={currentPage}
        navigator={
         isDesktop ? undefined : (
          <NotePdfPageNavigator
           pageNumber={currentPage}
           pageCount={pageCount}
           onGoToPage={goToPage}
          />
         )
        }
        onSelect={(page) => {
         goToPage(page);
         if (isPhone) setSidebarOpen(false);
        }}
       />
      </div>
     ) : null}
     <div className="relative flex min-h-0 min-w-0 flex-1">
      <div ref={overlayRef} className="pointer-events-none absolute inset-2 z-20" />
      <div
       ref={scrollRef}
       className={cn(
        "relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain px-2 py-3 sm:px-4",
        // Room for the tool palette, so it never covers the writing on the page.
        isTablet && (palettePlace.atEnd ? "sm:pe-16" : "sm:ps-16"),
       )}
       data-pdf-scroll
      >
       <div
        className={cn(
         "grid justify-items-center gap-3",
         fitToContainer ? "w-full" : "mx-auto w-max min-w-full",
        )}
       >
        {document && slots && scrollArea ? (
         <NotePdfPages
          document={document}
          attachmentId={attachment.id}
          fileName={attachment.file_name}
          currentPage={currentPage}
          root={scrollArea}
          slots={slots}
          palettePlace={palettePlace}
          renderHeader={renderHeader}
          tools={tools}
          viewport={viewport}
          zoomWidth={pdfPageInlineSize(zoom)}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onGoToPage={goToPage}
          onReplace={onReplace}
          onRemove={onRemove}
         />
        ) : (
         <>
          {renderHeader()}
          <AppLoading
           variant="section"
           surface="card"
           label={t("loading")}
           className={cn(
            "min-h-[18rem] min-w-[18.75rem]",
            fitToContainer ? "w-full max-w-[60rem]" : "max-w-none",
           )}
          />
         </>
        )}
       </div>
      </div>
     </div>
    </div>
   )}
   <div ref={bottomRef} className="shrink-0" />
  </section>
 );
}

/** Every page slot, with the toolbar wiring the current page renders. */
function NotePdfPages({
 document,
 attachmentId,
 fileName,
 currentPage,
 root,
 slots,
 palettePlace,
 renderHeader,
 tools,
 viewport,
 zoomWidth,
 sidebarOpen,
 onToggleSidebar,
 onGoToPage,
 onReplace,
 onRemove,
}: {
 document: PdfDocument;
 attachmentId: string;
 fileName: string;
 currentPage: number;
 root: HTMLElement;
 slots: CommandProps["slots"];
 palettePlace: CommandProps["palettePlace"];
 renderHeader: CommandProps["renderHeader"];
 tools: PageProps["tools"];
 viewport: CommandProps["viewport"];
 zoomWidth: string;
 sidebarOpen: boolean;
 onToggleSidebar: () => void;
 onGoToPage: (page: number) => void;
 onReplace: () => void;
 onRemove: () => void;
}) {
 const [aspectRatio, setAspectRatio] = useState(DEFAULT_PDF_PAGE_ASPECT);
 useEffect(() => {
  let active = true;
  void document.getPage(1).then((page) => {
   const size = page.getViewport({ scale: 1 });
   if (active) setAspectRatio(size.width / size.height);
  });
  return () => {
   active = false;
  };
 }, [document]);

 const commandProps: CommandProps = {
  fileName,
  pageCount: document.numPages,
  onGoToPage,
  viewport,
  onReplace,
  onRemove,
  sidebarOpen,
  onToggleSidebar,
  slots,
  palettePlace,
  renderHeader,
 };

 return Array.from({ length: document.numPages }, (_, index) => {
  const pageNumber = index + 1;
  return (
   <NotePdfPageSlot
    key={pageNumber}
    pageNumber={pageNumber}
    aspectRatio={aspectRatio}
    root={root}
    isCurrent={pageNumber === currentPage}
    widthStyle={zoomWidth}
    fitToContainer={viewport.fitToContainer}
    renderPage={() => (
     <NotePdfPage
      document={document}
      attachmentId={attachmentId}
      pageNumber={pageNumber}
      aspectRatio={aspectRatio}
      tools={tools}
      isCurrent={pageNumber === currentPage}
      commandProps={commandProps}
     />
    )}
   />
  );
 });
}
