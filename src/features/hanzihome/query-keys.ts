import type { AggregateFilters, AggregateKind } from "./repositories/hanzihome-content-resources";
import type { HanziHomeSearchRequest } from "./search/types";
import type { WordEdits } from "./vocabulary-index/learner-words";

type LessonResourceKind = "overview" | "sections" | "vocabulary" | "grammar";
type UserScope = string | null;

function scopedResourceKey(root: readonly string[], ownerOrResource: UserScope, resource?: string) {
 // One-argument calls are legacy invalidation roots. All user-owned query reads
 // introduced/updated in Phase 0 pass both owner + resource.
 return resource === undefined ? [...root] : [...root, ownerOrResource, resource];
}

export const hanzihomeQueryKeys = {
 root: ["hanzihome"],
 learningState: (userId: UserScope) => ["hanzihome", "learning-state", userId],
 catalogRoot: ["hanzihome", "catalog"],
 radicalCharacters: ["hanzihome", "radical-characters"],
 radicals: ["hanzihome", "radicals"],
 libraryCovers: ["hanzihome", "library-covers"],
 catalog: (includeLessons: boolean) => ["hanzihome", "catalog", { includeLessons }],
 courseLessons: (courseId: string) => ["hanzihome", "course-lessons", courseId],
 lessonDetail: (lessonId: string | null) => ["hanzihome", "lesson-detail", lessonId],
 lessonResource: (lessonId: string, resource: LessonResourceKind) => [
  "hanzihome",
  "lesson-resource",
  lessonId,
  resource,
 ],
 aggregate: (kind: AggregateKind, filters: AggregateFilters) => [
  "hanzihome",
  `aggregate-${kind}`,
  filters,
 ],
 listeningLesson: (lessonId: string) => ["hanzihome", "listening", "lesson", lessonId],
 readerDocuments: (kind?: string) => ["hanzihome", "reader", "documents", kind ?? "all"],
 readerDocument: (documentId: string) => ["hanzihome", "reader", "document", documentId],
 // Optional-resource forms keep pre-Phase-0 invalidation callers source-compatible.
 // User-owned Reader query reads pass owner explicitly.
 readerState: (ownerOrDocument: UserScope, documentId?: string) =>
  scopedResourceKey(["hanzihome", "reader", "state"], ownerOrDocument, documentId),
 readerSessionUser: ["hanzihome", "reader", "session-user"],
 readerDailyState: (ownerOrDate: UserScope, publishedDate?: string) =>
  scopedResourceKey(["hanzihome", "reader", "daily-state"], ownerOrDate, publishedDate),
 readerPersonalState: (ownerOrNode: UserScope, nodeId?: string) =>
  scopedResourceKey(["hanzihome", "reader", "personal-state"], ownerOrNode, nodeId),
 readerDataQuality: ["hanzihome", "reader", "data-quality"],
 readerAnnotations: (ownerOrDocument: UserScope, documentId?: string) =>
  scopedResourceKey(["hanzihome", "reader", "annotations"], ownerOrDocument, documentId),
 readerPronunciationOverrides: (ownerOrDocument: UserScope, documentId?: string) =>
  scopedResourceKey(
   ["hanzihome", "reader", "pronunciation-overrides"],
   ownerOrDocument,
   documentId,
  ),
 readerPdfAnnotations: (userId: UserScope) => ["hanzihome", "reader", "pdf-annotation", userId],
 readerPdfAnnotation: (
  ownerOrAsset: UserScope,
  assetOrPage: string | number,
  pageNumber?: number,
 ) =>
  pageNumber === undefined
   ? ["hanzihome", "reader", "pdf-annotation", null, ownerOrAsset, assetOrPage]
   : ["hanzihome", "reader", "pdf-annotation", ownerOrAsset, assetOrPage, pageNumber],
 practiceAttempts: (ownerOrSurface: UserScope, surfaceOrContent: string, contentId?: string) =>
  contentId === undefined
   ? ["hanzihome", "practice-attempts", null, ownerOrSurface, surfaceOrContent]
   : ["hanzihome", "practice-attempts", ownerOrSurface, surfaceOrContent, contentId],
 practiceAttemptsForUser: (userId: UserScope) => ["hanzihome", "practice-attempts", userId],
 practiceAttemptsRecent: (userId: UserScope, surface: string) => [
  "hanzihome",
  "practice-attempts",
  userId,
  surface,
  "recent",
 ],
 practiceAttemptsCount: (userId: UserScope, surface: string, since: string) => [
  "hanzihome",
  "practice-attempts",
  userId,
  surface,
  "count",
  since,
 ],
 latestPracticeAttempts: (userId: UserScope, surface: string, contentIds: readonly string[]) => [
  "hanzihome",
  "practice-attempts",
  userId,
  "latest",
  surface,
  contentIds,
 ],
 latestPracticeAttemptsForUser: (userId: UserScope) => [
  "hanzihome",
  "practice-attempts",
  userId,
  "latest",
 ],
 // Attempts of the owner that still wait on this device.
 queuedPracticeAttempts: (userId: UserScope) => [
  "hanzihome",
  "practice-attempts",
  userId,
  "queued",
 ],
 savePracticeAttempt: (userId: UserScope) => ["hanzihome", "practice-attempts", userId, "save"],
 homeLearningOverview: (userId: UserScope) => ["hanzihome", "home-learning-overview", userId],
 aiConversationRuntimeHealth: (runtimeKeyId: string) => [
  "hanzihome",
  "ai-conversation",
  "runtime-health",
  runtimeKeyId,
 ],
 ttsLibrary: ["hanzihome", "tts", "library"],
 ttsLibraryForUser: (userId: UserScope) => ["hanzihome", "tts", "library", userId],
 canEdit: ["hanzihome", "can-edit"],
 canEditForUser: (userId: UserScope) => ["hanzihome", "can-edit", userId],
 rememberedTextbookLessons: (bookKey: string) => [
  "hanzihome",
  "textbook-lesson",
  "remembered",
  bookKey,
 ],
 textbookLesson: (bookKey: string, lessonNumber: number) => [
  "hanzihome",
  "textbook-lesson",
  bookKey,
  lessonNumber,
 ],
 vocabularyRoot: ["hanzihome", "vocabulary"],
 reusedVocabulary: ["hanzihome", "vocabulary", "reused"],
 vocabularyWord: (hanzi: string) => ["hanzihome", "vocabulary", "word", hanzi],
 vocabularyEntries: (requests: readonly string[]) => [
  "hanzihome",
  "vocabulary",
  "entries",
  requests,
 ],
 itVocabulary: ["hanzihome", "vocabulary", "it"],
 searchRoot: ["hanzihome", "search"],
 // Results include the user's own notes, so the owner is part of the key.
 search: (
  userId: UserScope,
  params: Pick<HanziHomeSearchRequest, "q" | "category" | "courseId" | "lessonId">,
 ) => ["hanzihome", "search", userId, params],
 // Derived from the static textbook corpus, which is loaded on demand.
 bookmarkedTextbookGroups: (lessonIds: readonly string[]) => [
  "hanzihome",
  "bookmarked-textbook",
  "groups",
  [...lessonIds],
 ],
 // Lesson summaries of every library textbook, for the PiP "any lesson" picker.
 selectableTextbookGroups: ["hanzihome", "bookmarked-textbook", "selectable-groups"],
 // The learner's edits are laid over the lessons while the bundle is built.
 bookmarkedTextbookBundle: (lessonIds: readonly string[], edits: WordEdits) => [
  "hanzihome",
  "bookmarked-textbook",
  "bundle",
  [...lessonIds],
  edits,
 ],
};
