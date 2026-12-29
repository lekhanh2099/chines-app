import type {
 CustomVocabItem,
 LessonTextDisplaySettings,
 UserLearningState,
} from "@/features/hanzihome/types";
import {
 bookStudiedAtMs,
 defaultLessonTextDisplaySettings,
 defaultTextbookDisplaySettings,
 normalizeLearningState,
} from "@/features/hanzihome/utils/learning-state";
import {
 DEFAULT_DIALOGUE_VOICE_A,
 DEFAULT_DIALOGUE_VOICE_B,
} from "@/stores/speech/dialogue-voice-store";

function mergeScalarField<T>(base: T, local: T, remote: T): T {
 return Object.is(local, base) ? remote : local;
}

function mergeLessonTextDisplayMode(
 base: UserLearningState["settings"]["lessonTextDisplayMode"],
 local: UserLearningState["settings"]["lessonTextDisplayMode"],
 remote: UserLearningState["settings"]["lessonTextDisplayMode"],
): LessonTextDisplaySettings | undefined {
 if (base === undefined && local === undefined && remote === undefined) return undefined;

 const baseValue = base ?? defaultLessonTextDisplaySettings;
 const localValue = local ?? defaultLessonTextDisplaySettings;
 const remoteValue = remote ?? defaultLessonTextDisplaySettings;

 return {
  showPinyin: mergeScalarField(baseValue.showPinyin, localValue.showPinyin, remoteValue.showPinyin),
  autoDetectPinyin: mergeScalarField(
   baseValue.autoDetectPinyin,
   localValue.autoDetectPinyin,
   remoteValue.autoDetectPinyin,
  ),
  showMeaning: mergeScalarField(
   baseValue.showMeaning,
   localValue.showMeaning,
   remoteValue.showMeaning,
  ),
  showAnswers: mergeScalarField(
   baseValue.showAnswers,
   localValue.showAnswers,
   remoteValue.showAnswers,
  ),
  showSeparableVerbs: mergeScalarField(
   baseValue.showSeparableVerbs,
   localValue.showSeparableVerbs,
   remoteValue.showSeparableVerbs,
  ),
  hanziFont: mergeScalarField(baseValue.hanziFont, localValue.hanziFont, remoteValue.hanziFont),
  hanziSize: mergeScalarField(baseValue.hanziSize, localValue.hanziSize, remoteValue.hanziSize),
  revealMode: mergeScalarField(baseValue.revealMode, localValue.revealMode, remoteValue.revealMode),
 };
}

function mergeMembershipList(base: string[], local: string[], remote: string[]) {
 const baseSet = new Set(base);
 const localSet = new Set(local);
 const removedLocally = new Set(base.filter((id) => !localSet.has(id)));
 const merged = remote.filter((id) => !removedLocally.has(id));
 const mergedSet = new Set(merged);

 for (const id of local) {
  if (baseSet.has(id) || mergedSet.has(id)) continue;
  merged.push(id);
  mergedSet.add(id);
 }

 return merged;
}

function mergeCustomVocabItem(
 base: CustomVocabItem,
 local: CustomVocabItem,
 remote: CustomVocabItem,
): CustomVocabItem {
 return {
  id: remote.id,
  wordId: mergeScalarField(base.wordId, local.wordId, remote.wordId),
  placeId: mergeScalarField(base.placeId, local.placeId, remote.placeId),
  hanzi: mergeScalarField(base.hanzi, local.hanzi, remote.hanzi),
  pinyin: mergeScalarField(base.pinyin, local.pinyin, remote.pinyin),
  meaning: mergeScalarField(base.meaning, local.meaning, remote.meaning),
  hanviet: mergeScalarField(base.hanviet, local.hanviet, remote.hanviet),
  pos: mergeScalarField(base.pos, local.pos, remote.pos),
  note: mergeScalarField(base.note, local.note, remote.note),
  exampleZh: mergeScalarField(base.exampleZh, local.exampleZh, remote.exampleZh),
  exampleVi: mergeScalarField(base.exampleVi, local.exampleVi, remote.exampleVi),
  sourceLabel: mergeScalarField(base.sourceLabel, local.sourceLabel, remote.sourceLabel),
  createdAt: mergeScalarField(base.createdAt, local.createdAt, remote.createdAt),
 };
}

function mergeCustomVocabList(
 base: UserLearningState["settings"]["customVocab"],
 local: UserLearningState["settings"]["customVocab"],
 remote: UserLearningState["settings"]["customVocab"],
): UserLearningState["settings"]["customVocab"] {
 if (!base && !local && !remote) return undefined;
 const baseById = new Map((base ?? []).map((item) => [item.id, item]));
 const localById = new Map((local ?? []).map((item) => [item.id, item]));
 const remoteById = new Map((remote ?? []).map((item) => [item.id, item]));

 const removedLocally = new Set<string>();
 for (const id of baseById.keys()) {
  if (!localById.has(id)) removedLocally.add(id);
 }

 const mergedMap = new Map<string, CustomVocabItem>();
 for (const [id, remoteItem] of remoteById.entries()) {
  if (!removedLocally.has(id)) {
   mergedMap.set(id, remoteItem);
  }
 }
 for (const [id, localItem] of localById.entries()) {
  const baseItem = baseById.get(id);
  const remoteItem = remoteById.get(id);
  if (!baseItem || !remoteItem) {
   mergedMap.set(id, localItem);
   continue;
  }
  mergedMap.set(id, mergeCustomVocabItem(baseItem, localItem, remoteItem));
 }

 return Array.from(mergedMap.values());
}

/** Each word or meaning on its own: what this device edited or undid since `base` applies. */
function mergeEdits<Edit extends { editedAt: string }>(
 base: Record<string, Edit> = {},
 local: Record<string, Edit> = {},
 remote: Record<string, Edit> = {},
): Record<string, Edit> {
 const merged = { ...remote };
 for (const key of new Set([...Object.keys(base), ...Object.keys(local)])) {
  if (local[key]?.editedAt === base[key]?.editedAt) continue;
  if (local[key]) merged[key] = local[key];
  else delete merged[key];
 }
 return merged;
}

/** Per book, the later study time wins; books only one side knows are kept. */
function mergeLatestTimestamps(
 local: UserLearningState["settings"]["bookLastStudiedAt"],
 remote: UserLearningState["settings"]["bookLastStudiedAt"],
): UserLearningState["settings"]["bookLastStudiedAt"] {
 if (!local && !remote) return undefined;
 const merged = { ...remote };
 for (const [key, studiedAt] of Object.entries(local ?? {})) {
  if (bookStudiedAtMs(studiedAt) > bookStudiedAtMs(merged[key])) merged[key] = studiedAt;
 }
 return merged;
}

/**
 * Rebase one pending local learning-state generation over the latest remote row.
 *
 * Conflict policy:
 * - scalar settings merge per field; a same-field conflict keeps the pending local intent;
 * - collection and resume orders compare IDs by position; changed local sequences win as a whole;
 * - lesson display settings merge per nested field against the product defaults when absent;
 * - per-book study times (`bookLastStudiedAt`) keep the later timestamp per book, so recency
 *   from either generation survives and the most recent book is the same on every device;
 * - bookmark arrays are membership sets: local add/remove deltas apply to the latest remote set;
 * - edits of store words merge per word and per place; an edit undone here stays undone.
 */
export function mergeLearningStateAfterConflict({
 base,
 local,
 remote,
}: {
 base: UserLearningState;
 local: UserLearningState;
 remote: UserLearningState;
}): UserLearningState {
 const settings = { ...remote.settings };
 settings.lastCourseId = mergeScalarField(
  base.settings.lastCourseId,
  local.settings.lastCourseId,
  remote.settings.lastCourseId,
 );
 settings.lastLessonId = mergeScalarField(
  base.settings.lastLessonId,
  local.settings.lastLessonId,
  remote.settings.lastLessonId,
 );
 settings.lastModule = mergeScalarField(
  base.settings.lastModule,
  local.settings.lastModule,
  remote.settings.lastModule,
 );
 settings.density = mergeScalarField(
  base.settings.density,
  local.settings.density,
  remote.settings.density,
 );
 settings.vocabDetailTab = mergeScalarField(
  base.settings.vocabDetailTab,
  local.settings.vocabDetailTab,
  remote.settings.vocabDetailTab,
 );
 const baseCollectionOrder = base.settings.libraryCollectionOrder;
 const localCollectionOrder = local.settings.libraryCollectionOrder;
 if (
  localCollectionOrder?.length !== baseCollectionOrder?.length ||
  localCollectionOrder?.some((id, index) => id !== baseCollectionOrder?.[index])
 ) {
  if (localCollectionOrder === undefined) delete settings.libraryCollectionOrder;
  else settings.libraryCollectionOrder = localCollectionOrder;
 }
 // Hiding is per collection, so independent hides/unhides on two devices must both survive.
 if (
  base.settings.libraryHiddenCollections !== undefined ||
  local.settings.libraryHiddenCollections !== undefined ||
  remote.settings.libraryHiddenCollections !== undefined
 ) {
  settings.libraryHiddenCollections = mergeMembershipList(
   base.settings.libraryHiddenCollections ?? [],
   local.settings.libraryHiddenCollections ?? [],
   remote.settings.libraryHiddenCollections ?? [],
  );
 }
 const baseResumeOrder = base.settings.libraryResumeOrder;
 const localResumeOrder = local.settings.libraryResumeOrder;
 if (
  localResumeOrder?.length !== baseResumeOrder?.length ||
  localResumeOrder?.some((id, index) => id !== baseResumeOrder?.[index])
 ) {
  if (localResumeOrder === undefined) delete settings.libraryResumeOrder;
  else settings.libraryResumeOrder = localResumeOrder;
 }
 // Each speaker's voice is an independent choice: A changed here and B there both survive.
 if (
  base.settings.dialogueVoices !== undefined ||
  local.settings.dialogueVoices !== undefined ||
  remote.settings.dialogueVoices !== undefined
 ) {
  const defaultVoices = { a: DEFAULT_DIALOGUE_VOICE_A, b: DEFAULT_DIALOGUE_VOICE_B };
  const baseVoices = base.settings.dialogueVoices ?? defaultVoices;
  const localVoices = local.settings.dialogueVoices ?? defaultVoices;
  const remoteVoices = remote.settings.dialogueVoices ?? defaultVoices;
  settings.dialogueVoices = {
   a: mergeScalarField(baseVoices.a, localVoices.a, remoteVoices.a),
   b: mergeScalarField(baseVoices.b, localVoices.b, remoteVoices.b),
  };
 }
 settings.lessonTextDisplayMode = mergeLessonTextDisplayMode(
  base.settings.lessonTextDisplayMode,
  local.settings.lessonTextDisplayMode,
  remote.settings.lessonTextDisplayMode,
 );

 const bookDisplayModes = { ...remote.settings.bookDisplayModes };
 for (const [key, localDisplay] of Object.entries(local.settings.bookDisplayModes ?? {})) {
  const inherited = key.startsWith("static:")
   ? defaultTextbookDisplaySettings
   : (base.settings.lessonTextDisplayMode ?? defaultLessonTextDisplaySettings);
  const baseDisplay = base.settings.bookDisplayModes?.[key] ?? inherited;
  const display = mergeLessonTextDisplayMode(
   baseDisplay,
   localDisplay,
   remote.settings.bookDisplayModes?.[key] ?? baseDisplay,
  );
  if (display) bookDisplayModes[key] = display;
 }
 if (Object.keys(bookDisplayModes).length) settings.bookDisplayModes = bookDisplayModes;
 const bookResume = { ...remote.settings.bookResume };
 for (const [key, target] of Object.entries(local.settings.bookResume ?? {})) {
  const previous = base.settings.bookResume?.[key];
  if (previous?.lessonId !== target.lessonId || previous?.module !== target.module) {
   // Lesson and module are one navigation target, never independently merged.
   bookResume[key] = target;
  }
 }
 if (Object.keys(bookResume).length) settings.bookResume = bookResume;
 const bookLastStudiedAt = mergeLatestTimestamps(
  local.settings.bookLastStudiedAt,
  remote.settings.bookLastStudiedAt,
 );
 if (bookLastStudiedAt) settings.bookLastStudiedAt = bookLastStudiedAt;
 const mergedCustomVocab = mergeCustomVocabList(
  base.settings.customVocab,
  local.settings.customVocab,
  remote.settings.customVocab,
 );
 if (mergedCustomVocab === undefined) delete settings.customVocab;
 else settings.customVocab = mergedCustomVocab;
 if (base.settings.wordEdits ?? local.settings.wordEdits ?? remote.settings.wordEdits) {
  settings.wordEdits = mergeEdits(
   base.settings.wordEdits,
   local.settings.wordEdits,
   remote.settings.wordEdits,
  );
 }
 if (base.settings.meaningEdits ?? local.settings.meaningEdits ?? remote.settings.meaningEdits) {
  settings.meaningEdits = mergeEdits(
   base.settings.meaningEdits,
   local.settings.meaningEdits,
   remote.settings.meaningEdits,
  );
 }
 if (base.settings.readingEdits ?? local.settings.readingEdits ?? remote.settings.readingEdits) {
  settings.readingEdits = mergeEdits(
   base.settings.readingEdits,
   local.settings.readingEdits,
   remote.settings.readingEdits,
  );
 }
 if (
  base.settings.placePinyinEdits ??
  local.settings.placePinyinEdits ??
  remote.settings.placePinyinEdits
 ) {
  settings.placePinyinEdits = mergeEdits(
   base.settings.placePinyinEdits,
   local.settings.placePinyinEdits,
   remote.settings.placePinyinEdits,
  );
 }

 const bookmarks = {
  lessons: mergeMembershipList(
   base.bookmarks.lessons ?? [],
   local.bookmarks.lessons ?? [],
   remote.bookmarks.lessons ?? [],
  ),
  vocab: mergeMembershipList(
   base.bookmarks.vocab ?? [],
   local.bookmarks.vocab ?? [],
   remote.bookmarks.vocab ?? [],
  ),
  grammar: mergeMembershipList(
   base.bookmarks.grammar ?? [],
   local.bookmarks.grammar ?? [],
   remote.bookmarks.grammar ?? [],
  ),
  radicals: mergeMembershipList(
   base.bookmarks.radicals ?? [],
   local.bookmarks.radicals ?? [],
   remote.bookmarks.radicals ?? [],
  ),
 };

 return normalizeLearningState({
  settings,
  bookmarks,
 });
}
