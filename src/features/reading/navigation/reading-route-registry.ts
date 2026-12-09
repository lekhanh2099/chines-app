import type { ReaderDocumentRow } from "../model/reading-resource.schemas";

export function resolveReadingDocumentHref(document: ReaderDocumentRow): string {
 switch (document.kind) {
  case "hsk":
   return `/hsk/${document.slug.replace(/^hsk-/u, "")}`;
  case "humanities":
   return `/humanities?document=${encodeURIComponent(document.id)}`;
  case "personal":
   return `/personal-learning/${document.slug}`;
  case "daily":
   return "/daily-reading";
  case "core":
  case "reinforcement":
  case "mock":
   return "";
 }
}
