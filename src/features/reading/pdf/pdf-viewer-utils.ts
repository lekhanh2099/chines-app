import type { PdfPoint } from "@/features/reading/pdf/pdf-annotations";
import type { ReaderPdfAsset } from "@/features/reading/model/reading-assets.schemas";

export function pdfAssetIdForDocument(
 resourceFile: ReaderPdfAsset["resourceFile"],
 pdfPage: ReaderPdfAsset["pdfPage"],
 assets: ReadonlyArray<ReaderPdfAsset>,
) {
 const asset = assets.find(
  (candidate) => candidate.resourceFile === resourceFile && candidate.pdfPage === pdfPage,
 );
 return asset?.id ?? null;
}

export function pdfHref(asset: ReaderPdfAsset) {
 return `/resources/${asset.resourceFile}#page=${asset.pdfPage}`;
}

export function importedPdfAssetId(asset: ReaderPdfAsset) {
 return `hanzihome-studio-asset:public/resources/${asset.resourceFile}`;
}

const PDF_BASE_PAGE_WIDTH_REM = 45;
/** Small enough to hold a page fitted to a phone's width. */
export const PDF_MIN_ZOOM = 40;
export const PDF_MAX_ZOOM = 300;
const PDF_ZOOM_STEP = 25;

export function clampPdfZoom(value: number): number {
 if (!Number.isFinite(value)) return 100;
 return Math.min(PDF_MAX_ZOOM, Math.max(PDF_MIN_ZOOM, value));
}

export function previousPdfZoom(zoom: number): number {
 const normalized = clampPdfZoom(zoom);
 return clampPdfZoom(Math.floor((normalized - 1) / PDF_ZOOM_STEP) * PDF_ZOOM_STEP);
}

export function nextPdfZoom(zoom: number): number {
 const normalized = clampPdfZoom(zoom);
 return clampPdfZoom(Math.ceil((normalized + 1) / PDF_ZOOM_STEP) * PDF_ZOOM_STEP);
}

export function pdfPageWidthRem(zoom: number): number {
 return PDF_BASE_PAGE_WIDTH_REM * (clampPdfZoom(zoom) / 100);
}

/** Set on the scroll area while a zoom gesture runs, to resize the pages without rendering. */
export const PDF_LIVE_WIDTH = "--pdf-live-width";

/** The page's width at `zoom`, following a zoom gesture in progress. */
export function pdfPageInlineSize(zoom: number): string {
 return `var(${PDF_LIVE_WIDTH}, ${pdfPageWidthRem(zoom)}rem)`;
}

export function normalizedPdfPoint(clientX: number, clientY: number, rect: DOMRect): PdfPoint {
 return {
  x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
  y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
 };
}
