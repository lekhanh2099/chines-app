# Current system architecture

## Runtime boundaries

```text
Browser UI
  → TanStack Query hooks
  → typed API client + Zod response validation
  → Next.js route handlers
  → static content adapters (shared content) or server-only repositories (learner data)
  → checked-in static JSON or Supabase tables/RPCs
```

Shared content is checked-in static JSON and Supabase holds learner data that
names the content by id ([ADR 0001](../adr/0001-shared-content-and-learner-data.md)):

| What                                                           | Where                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------ |
| Every word, written once ([below](#vocabulary-ownership))      | `static-json/words.json`                                           |
| Textbooks and the converted courses (Giáo trình Hán ngữ, Boya) | `static-json/*.json`, `static-json/courses/*.json`                 |
| Built-in Hanzi Studio courses                                  | `static-json/studio-seed.json`                                     |
| Radicals; explained characters of a radical                    | `static-json/radicals.json`; `static-json/radical-character*.json` |
| Exam material                                                  | `src/features/exam-hub/data/*.json`                                |
| Checked answers ([below](#saved-answers))                      | `hanzihome_practice_attempts`                                      |
| Words a learner added, changed or saved                        | `user_learning_state`                                              |
| Bookmarks, place in each book, display preferences             | `user_learning_state`                                              |
| Completion and exercise answers of the Studio Reader           | `hanzihome_reader_progress`                                        |
| Vocabulary grading, shadowing progress, listening playlists    | `hanzihome_personal_learning_state`                                |
| Notes, annotations, artifacts, AI settings and conversations   | their own tables, one owner per row                                |
| Library covers, the one shared thing that is edited in the app | `hanzihome_library_covers`                                         |

Daily Reading has [a storage contract of its own](daily-reading-generation-handoff.md).

Textbooks and converted courses render in the textbook reader
(`/textbooks/[book]/N`). The Studio courses are served by a server-only adapter
through the catalog, lesson, vocabulary, aggregate and listening routes; unknown
ids answer not found. Shared content is not edited in the app.

## Vocabulary ownership

There is one store of words. `static-json/words.json` writes a word once: its id,
characters, traditional form, pinyin and Hán Việt. The id is the written form; a
further reading of that form has its reading in the id (`只`, `只 zhī`). Lessons,
the word tables inside them, the speaking drills, the IT word list and the Studio
seed point at the word by id and keep only what belongs to that place: the
meaning, the part of speech and the id of the row. `static-json/lesson-words.ts`
writes the words into a lesson when it is loaded, so everything after the loaders
sees whole words. `npm run content:words` links new content to the store
([how](../../.agents/skills/hanzihome-content-editing/SKILL.md#add-or-correct-content)).

`vocabulary-index/` turns this around for the store page, the word sheet and the
word pages: a word with all its places and the meaning in each. The index is built
once per server process, because it only changes with a deployment.
`static-json/courses/vocab-details.json` adds category, level and Chinese part of
speech to the words of the converted courses.

What a learner does to words is in `user_learning_state.settings`:

| Setting            | What it holds                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `wordEdits`        | Their pinyin and Hán Việt by word id, shown in every place that has the word                           |
| `meaningEdits`     | Their meaning for one place, by the id of its row and of the word                                      |
| `placePinyinEdits` | How the word reads at one place, by the id of its row: 落 is `lào` in one lesson and `luò` in the next |
| `customVocab`      | "Từ của bạn": words they typed themselves, and words of the store they saved (these have a `wordId`)   |

`vocabulary-index/learner-words.ts` lays this over the shared words in the browser.
A screen that shows words of the content passes them through it with `useWordEdits()`
(`editTextbookLesson`, `editPlacedWord`, `editReaderVocabulary`); it neither fetches
nor stores them again. A field that was not edited keeps following the store. A saved
word shows what the store has now; the text saved with it only stands in while the
store cannot be reached. Recorded voices read what the book says, not the edit.

## Corrected pinyin

A learner corrects pinyin by tapping it above a character. The word of a content row is kept in
`placePinyinEdits` (above); its flashcards read the same. Characters of a text are kept in
`user_learning_state.settings.readingEdits` with the words around them, not with an offset in the
paragraph. `pronunciation/learned-readings.ts` turns them into overrides for any text: the same words
between two punctuation marks, the same word of two or more characters, or the character between the
same two neighbours. A character with several readings is never changed everywhere. Where the content
gives the pinyin itself, only a correction of the same words goes before it. A screen that detects
pinyin takes the overrides from `useLearnedReadings()`. Reading documents still keep theirs per
paragraph in `hanzihome_reader_pronunciation_overrides`.

## Read contracts

| Screen/resource        | Owner                                            | Payload rule                                                                                                        | Query key family              |
| ---------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Course library         | `/api/hanzihome/catalog`                         | Studio course summary and counts; radicals are opt-in                                                               | `hanzihome/catalog`           |
| Radicals               | `useRadicals`, a chunk loaded on demand          | The whole list, once per visit                                                                                      | `hanzihome/radicals`          |
| Course lesson picker   | catalog API with `courseId`                      | Lesson summaries for one course                                                                                     | `hanzihome/course-lessons`    |
| Lesson workspace       | `/api/hanzihome/lessons/[lessonId]`              | One selected Studio lesson detail                                                                                   | `hanzihome/lesson-detail`     |
| Vocabulary store       | server component + `/api/hanzihome/vocabulary/*` | One page of results, one word, up to 40 words by id, the reused words or the IT list; the store stays on the server | `hanzihome/vocabulary`        |
| Learning state         | `/api/learning-state`                            | Authenticated user state only                                                                                       | `hanzihome/learning-state`    |
| Saved answers          | `/api/hanzihome/practice/attempts?mode=latest`   | Newest attempt of each item of one lesson, with the number of attempts                                              | `hanzihome/practice-attempts` |
| Studio Reader catalog  | `/api/hanzihome/reader/documents`                | One selected static collection at a time                                                                            | `hanzihome/reader/documents`  |
| Studio Reader document | `/api/hanzihome/reader/documents/[documentId]`   | One static document and resolved references                                                                         | `hanzihome/reader/document`   |
| Global search          | `/api/hanzihome/search`                          | Ranked, capped results + category counts                                                                            | `hanzihome/search`            |

Global search is server-side (`src/features/hanzihome/search/server/`, MiniSearch).
The static index (extended textbooks, converted course books, Studio grammar course,
Studio Reader, radicals) is built lazily from the checked-in corpus once per process, so
new content is included on deploy without an index step. The user's own notes are read
live per request and never cached across users. Exercise answers stay out of the index.
The browser never downloads the index; it adds the words the learner added or edited to
the results by itself (`search/learner-search-results.ts`).

The browser client validates every response envelope before data reaches UI state. Loading, error, and empty are separate states; an API failure must not become an empty catalog.

## Write contracts

Writes of learner data use the smallest stable entity ID and the smallest owning node. Route handlers resolve the authenticated user, verify ownership/editability and parent-child relationships, then perform a row-level update or a purpose-built RPC. Normal edits do not delete and reinsert child arrays.

Generated database types live in `src/types/supabase.generated.ts`. Zod schemas define network and form boundaries; generated types define database client boundaries. Neither replaces the other.

### Saved answers

`hanzihome_practice_attempts` keeps every checked answer of a signed-in learner and never
changes one. Practice screens show the newest attempt of each item again, so there is no
second copy of the current answer. Three columns name the item:

| Practice                                        | `surface`     | `content_id`            | `direction`                   |
| ----------------------------------------------- | ------------- | ----------------------- | ----------------------------- |
| Textbook exercises, on the page or step by step | `exercise`    | lesson id               | block id of the exercise      |
| Exam hub                                        | `exercise`    | `exam-hub:nhip-cau-tc1` | item id                       |
| Lesson translation                              | `translation` | block id of the segment | direction of the translation  |
| Lesson dictation                                | `dictation`   | lesson id               | id of the sentence or passage |

`src/features/hanzihome/practice/saved-answers/` owns the way to the server and back:

- A screen reads all its items with one request (`mode=latest`, at most 200 content ids)
  through `useExerciseAnswers`, `useTranslationAnswers` or `useDictationAnswers`. A new practice
  adds a hook of this kind rather than a request or a store of its own.
- A checked answer first goes to IndexedDB, then to the server. It keeps one id from the first
  try to the last, so the server stores it once however often it is sent. What cannot be sent
  waits on the device and leaves with the time of the answer when the app starts or the network is
  back (`AutoSyncReconnectBridge`). The route answers 400 only to what the database can never hold:
  such an answer leaves the queue, or it would keep the ones after it waiting for good.
- A blank answer, or the saved one checked again unchanged, is no new attempt.
- Saved work comes back as the learner left it, with its date and result. The key stays hidden until
  the learner checks the answer or opens the key.
- `previousAnswersStore` holds the switch that hides earlier answers, a preference of the device.
  Each practice shows it, in `SavedAnswersStrip` or on its own (`PreviousAnswersSwitch`). Moving it
  starts a new round (`useRoundState`): the items open blank again, but text that was never checked
  stays.
- A dictated sentence is numbered inside its paragraph, so its saved answer returns only while the
  text it was checked against is still that sentence.

News reading, vocabulary drills and the floating practice window do not restore answers.

### Backup and restore

The Free plan makes no backups. `npm run backup:export -- <folder>` copies every table of the
`public` schema from one snapshot, through the read-only SQL endpoint, and refuses a folder inside
this public repository. AI keys, sign-in accounts and Storage files (PDFs of notes) are not in the
copy. `npm run backup:restore-sql -- <folder> [table …]` prints SQL that adds missing rows and
changes no existing one. Running it on production needs the owner's confirmation like any other data
change.

### Production migration checkpoint

2026-11-13, project `pdrzkirlhbkmfpbcsujp`:

- Separately approved history-only repairs recorded `20261024124241` and
  `20260915160000` after proving their existing ACL and Auth function effects
  matched the repository. No Auth hook replay or session mutation occurred.
- Separately approved applications: `20261008113000` at 09:38:44 UTC,
  `20261113120000` at 09:42:47 UTC, and `20261113121000` at 09:45:12 UTC.
  Connector-generated versions `20261113093844`, `20261113094247` and
  `20261113094512` were reconciled to those canonical versions only after
  individual approval. Final registry matches all 17 repository migration files.
- Direct Notes/PDF writes and retired RPCs are revoked; CAS RPC ACLs are unchanged.
  Service-only browser RPC exposure is zero; 15 function changes add role guards
  only. The enrichment-job CHECK is validated and permits a deleted key's null
  live reference while preserving its required snapshot; 718 jobs, zero violations.
- Generated database types are unchanged. DATA-02 has zero cleanup candidates;
  no cleanup or business-row smoke writes occurred. The owner explicitly waived
  backup/PITR and production smoke; neither was verified. Local/CI regression
  success does not establish those production flows. Rollback requires separate
  approval: restore captured Notes/PDF grants, SEC-01 guard removal while retaining
  browser revokes, or DATA-07's prior strict CHECK as NOT VALID. Full grant restoration
  that would expose service-only RPCs to browsers is prohibited on production.

## Content modes

- Study Mode renders typed learner-facing view models and keeps answers collapsed.
- Debug/Audit Mode may expose unmapped payloads and source metadata when explicitly enabled.

## Failure behavior

- Query errors render a retryable error state, not an empty-state message.
- Missing optional study content renders an honest placeholder and review metadata; fabricated pinyin, meaning, progress, or rewards are forbidden.
- Server env is parsed centrally. Backend secrets never enter Client Components.
