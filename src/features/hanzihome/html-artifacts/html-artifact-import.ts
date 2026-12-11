import type { Nullable } from "./components/HtmlArtifactEditor";
import { createHtmlArtifactPayloadSchema } from "./html-artifact.schema";

const htmlFileNamePattern = /\.x?html?$/i;
const htmlMaxLength = createHtmlArtifactPayloadSchema.shape.html.maxLength ?? 2_000_000;
const titleMaxLength = createHtmlArtifactPayloadSchema.shape.title.maxLength ?? 200;

export type HtmlImportCandidate = {
 key: string;
 fileName: string;
 sizeBytes: number;
 title: string;
 html: string;
 /** Why the file cannot be imported; null when it can. */
 problem: Nullable<string>;
};

export function isHtmlFileName(fileName: string): boolean {
 return htmlFileNamePattern.test(fileName);
}

function decodeBasicEntities(text: string): string {
 return text
  .replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, " ")
  .replace(/&amp;/g, "&");
}

/** The page's own <title>, else the file name without its extension. */
export function getHtmlImportTitle(html: string, fileName: string): string {
 const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
 const fromTitle = titleMatch?.[1]
  ? decodeBasicEntities(titleMatch[1]).replace(/\s+/g, " ").trim()
  : "";
 const fromFileName = fileName.replace(htmlFileNamePattern, "").trim();
 return (fromTitle || fromFileName || "Tệp HTML mới").slice(0, titleMaxLength);
}

export function formatImportFileSize(sizeBytes: number): string {
 if (sizeBytes < 1024) return `${sizeBytes} B`;
 if (sizeBytes < 1024 * 1024) return `${Math.round(sizeBytes / 1024)} KB`;
 return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function readHtmlImportFile(file: File, key: string): Promise<HtmlImportCandidate> {
 const base = {
  key,
  fileName: file.name,
  sizeBytes: file.size,
  title: "",
  html: "",
 };
 if (!isHtmlFileName(file.name)) {
  return { ...base, problem: "Không phải file HTML, sẽ bỏ qua" };
 }
 const html = await file.text();
 if (!html.trim()) return { ...base, problem: "File rỗng, sẽ bỏ qua" };
 if (html.length > htmlMaxLength) {
  return { ...base, problem: "File quá lớn (tối đa khoảng 2 MB), sẽ bỏ qua" };
 }
 return {
  ...base,
  title: getHtmlImportTitle(html, file.name),
  html,
  problem: null,
 };
}

export function readHtmlImportFiles(files: File[]): Promise<HtmlImportCandidate[]> {
 return Promise.all(files.map((file) => readHtmlImportFile(file, crypto.randomUUID())));
}

export function downloadHtmlFile(title: string, html: string) {
 const safeName = title.replace(/[\\/:*?"<>|]+/g, "-").trim() || "tep-html";
 const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
 const link = document.createElement("a");
 link.href = url;
 link.download = `${safeName}.html`;
 link.click();
 window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
