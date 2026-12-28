# ADR 0001: Shared content is checked-in JSON, Supabase holds learner data

Status: accepted, 2026-12-28. Replaces the decision that Supabase tables are the runtime source of study content.

## Context

The app runs on the Supabase Free plan: 500 MB of database, 5 GB of traffic a month, a pause after a week with little activity, and no automatic backups. Shared content is read by everyone, changes only when somebody edits a lesson, and is safest where Git keeps its history. Learner data is the opposite: small, private and different for everybody.

## Decision

- Whatever every learner sees the same way is schema-validated JSON in this repository: lessons, exercises, grammar, words, radicals and exam material. It changes with a deployment.
- Every word is written once, in one store (`words.json`). Lessons, drills and word lists point at it and add only what the word means there.
- Supabase holds what belongs to a learner: answers, progress, notes, settings, uploads, and the words they added, changed or saved.
- A learner record names its content by the id of that content. The database is no second source of it.

Library covers are the one shared thing that stays in Supabase, because editors change them in the app. Daily Reading keeps its present storage until its own review.

## Consequences

- A correction of the content takes a commit and a deployment. The app has no editor for it. What a learner changes about a word is theirs alone: the app lays it over the word wherever it shows that word ([how](../architecture/current-system.md#vocabulary-ownership)).
- Shared content needs no database query. Lesson pages are built with the deployment and the browser keeps the rest until the next one, so lessons open even while the database is paused.
- Neither side stands in for the other: a database error never shows bundled content instead, and a missing lesson is never looked up in the database.
- Content ids are part of the data contract. Renumbering them would show every saved answer at another question, so `npm run content:check` guards them ([rules](../../src/features/hanzihome/AGENTS.md#content-ids)).
- Learner data needs copies of our own ([backup and restore](../architecture/current-system.md#backup-and-restore)).
- `hanzihome_vocab_items`, `hanzihome_words` and `hanzihome_radicals` held shared content until this decision. The app neither reads nor writes them; they stay for a rollback until the owner confirms their removal.
