# HanziHome Content Repository

This folder is the boundary between HanziHome UI and its content sources. All shared content is
checked-in static JSON under `src/features/hanzihome/static-json/`:

- textbooks and the converted courses render in the textbook reader; the built-in Hanzi Studio
  courses are served by `static-json/studio-published-content.server.ts` through the catalog,
  lesson, aggregate and listening routes;
- `static-json/words.json` holds every word once, and all other content points at it by id
  (`static-json/lesson-words.ts`). `static-json/courses/vocab-details.json` adds category, level and
  Chinese part of speech to the words of the converted courses
  (`static-json/course-vocabulary.server.ts`);
- `static-json/radicals.json` holds the radicals (`static-json/radicals-static-content.ts`).

`hanzihome-content-api-client.ts` is the validated browser client of those routes;
`hanzihome-content-resources.ts` holds the shared resource types and builders.

Do not add a write API for static content and do not read shared content from the database: it
belongs to the learners (see [content ownership](../../../../docs/adr/0002-content-ownership.md)).
