import "server-only";

import { getCourseTextbookCatalog } from "@/features/hanzihome/static-json/textbook-catalog";
import { getTextbookLessonOnServer } from "@/features/hanzihome/static-json/course-textbooks.server";
import { getRadicals } from "@/features/hanzihome/static-json/radicals-static-content";
import type { AuthenticatedRouteContext } from "@/lib/api/authenticated-route";
import { getUserNotesForSearch } from "@/services/notes/notes.service";

import type { HanziHomeSearchRequest } from "../types";
import { collectNoteDocuments } from "./collect-note-documents";
import { collectReaderDocuments } from "./collect-reader-documents";
import { collectTextbookDocuments } from "./collect-textbook-documents";
import {
 collectNavigationDocuments,
 collectRadicalDocuments,
 collectStudioCourseDocuments,
} from "./collect-course-documents";
import { createSearchEngine, prepareSearchQuery, type SearchEngine } from "./search-engine";
import { rankSearchHits } from "./search-ranking";

/** Notes are read live per request; this bounds the per-request read to the most recent notes. */
export const NOTE_SEARCH_LIMIT = 300;

const staticEnginesCache: { promise?: Promise<SearchEngine[]> } = {};

async function buildStaticSearchEngines() {
 const readerDocuments = await collectReaderDocuments();
 return [
  createSearchEngine([
   ...collectTextbookDocuments(),
   ...collectTextbookDocuments({
    catalog: getCourseTextbookCatalog(),
    getLesson: getTextbookLessonOnServer,
   }),
   ...collectStudioCourseDocuments(),
   ...collectNavigationDocuments(),
   ...readerDocuments,
  ]),
  // Scores count how rare a word is within its index. The radicals keep their own, so the many
  // lesson texts do not change how a radical ranks.
  createSearchEngine(collectRadicalDocuments(getRadicals())),
 ];
}

/**
 * The checked-in content: textbooks, the converted course books, the Studio course, Studio Reader,
 * the navigation shortcuts and the radicals. Indexed once per server process, because it only
 * changes with a deployment.
 */
function getStaticSearchEngines() {
 if (!staticEnginesCache.promise) {
  const promise = buildStaticSearchEngines();
  staticEnginesCache.promise = promise;
  promise.catch(() => {
   if (staticEnginesCache.promise === promise) delete staticEnginesCache.promise;
  });
 }
 return staticEnginesCache.promise;
}

async function getNoteSearchEngine(context: AuthenticatedRouteContext) {
 const rows = await getUserNotesForSearch(context.supabase, context.user.id, NOTE_SEARCH_LIMIT);
 return createSearchEngine(collectNoteDocuments(rows));
}

/** Searches the checked-in content and the user's own notes. */
export async function searchHanziHome(
 context: AuthenticatedRouteContext,
 request: HanziHomeSearchRequest,
) {
 const query = prepareSearchQuery(request.q);
 const [staticEngines, noteEngine] = await Promise.all([
  getStaticSearchEngines(),
  getNoteSearchEngine(context),
 ]);
 return rankSearchHits([...staticEngines, noteEngine], query, request);
}
