---
name: hanzihome-content-editing
description: Trace and change HanziHome shared content (lessons, exercises, words, radicals) - its loading, rendering, static JSON generation and import. Use when adding or correcting lesson data or when content contracts are affected, not for styling, copy-only changes or unrelated UI state.
metadata:
  author: chines-app
  version: "5.0"
  compatibility: chines-app HanziHome; static JSON content; TanStack Query; Zod
---

# HanziHome Content Editing

[`HanziHome AGENTS.md`](../../../src/features/hanzihome/AGENTS.md) owns the
Study/Debug, content-source, vocabulary, learning-state and persistence
invariants. Read it with the affected implementation; do not load a general
frontend workflow as a prerequisite.

## Trace the content contract

Identify mode (Study, Debug/Audit, API, Import or Query), content family,
rendered node, stable identity, query key and source.

```text
static JSON (textbooks, converted courses, Hanzi Studio seed, radicals)
→ schema/adapter (static-json/*, reader-adapters/*)
→ server route or server page
→ view model/renderer
```

Shared content is not edited in the app: change the JSON or its generator
(`course-conversion/`, `npm run content:build-courses`) and review the diff.
Inspect unsupported shapes before changing a renderer.

Words are written once in `static-json/words.json`; lessons and lists point at
them ([one store](../../../docs/architecture/current-system.md#vocabulary-ownership)).
Follow a word from its row through `static-json/lesson-words.ts` into the lesson
or into `vocabulary-index/`. For learning-state fields, trace the
persisted owner, sync agent and consumer enqueue path using the subtree
learning-state contract. HanziHome query keys belong in
`src/features/hanzihome/query-keys.ts`.

For explained characters, edit the notes in `docs/radicals/` and regenerate
with `npm run content:radical-characters`.

## Add or correct content

1. Read the [id rules](../../../src/features/hanzihome/AGENTS.md#content-ids): learners'
   answers and notes find their content by id. Correct a text under its id, give
   only new content a new id and leave every other id alone.
2. Write the words of new content whole (`hanzi`, `pinyin`, `hanviet`, `pos`,
   `meaning`), in the `vocab` of the lesson or in a table of words, and run
   `npm run content:words`. It replaces them by references and adds the words the
   store lacks. Read what it prints: where the new text spells a word in another way,
   the store's value is the one shown. Correct pinyin or Hán Việt in `words.json`,
   which changes it in every lesson, and a meaning in the lesson itself.
3. For a new exercise family, take the
   [persistence inventory](../../../src/features/hanzihome/AGENTS.md#4-api-and-persistence)
   first, and check that its answers can be saved and shown again
   ([contract](../../../docs/architecture/current-system.md#saved-answers)).
4. Run `npm run content:textbook-catalog` when the list of lessons changed, then
   `npm run content:check`. When it reports an id, repair the content; an entry in
   `scripts/content-id-exceptions.json` is for a break that the owner wants.
5. Open the lesson in the app and look at the changed part.

Imports follow the subtree
[content policy](../../../src/features/hanzihome/AGENTS.md#1-product-and-content-truth):
validate everything, reconcile counts and ids, and show the diff first.

## Context and verification

Use root skill routing for additional concerns. UI contracts are in
[`component-contracts.md`](../../../docs/ui/component-contracts.md), rendered
checks in [`ui-verification.md`](../../../docs/ui/ui-verification.md), and
interface copy/navigation in [`i18n.md`](../../../docs/architecture/i18n.md).
Load only the affected sections.

Select the tier from [root verification](../../../AGENTS.md#6-working-method),
renderer/query proof from
[subtree verification](../../../src/features/hanzihome/AGENTS.md#8-verification),
and relevant cases from
[coverage requirements](../../../docs/testing/frontend-flow-coverage.md#required-proof-by-change-type).

The handoff adds the content family, read owner, stable ID and residual data
risk to the root completion requirements.
