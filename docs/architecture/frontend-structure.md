# Frontend Structure and Ownership

This is the canonical directory and generic state-ownership contract for
`chines-app`. Domain-specific invariants remain in the nearest `AGENTS.md`.

## 1. Dependency direction

```text
src/app
  ↓ composes
src/features
  ↓ may use
src/components/layout
src/components/patterns
src/components/form
src/components/ui
src/lib

src/components/ui and src/lib MUST NOT depend on feature implementation.
```

Cross-feature imports are allowed only through a stable public contract. Do not
import another feature's internal component, hook or private helper because it
happens to be convenient.

## 2. Directory responsibilities

### `src/app`

Owns:

- route files;
- layouts;
- server route handlers;
- route-level composition;
- Next.js metadata and boundaries.

Does not own:

- large feature UI;
- business transformations;
- local copies of feature queries or form logic.

A page should normally import and compose a feature entry component.

### `src/features/<feature>`

Owns:

- product behavior;
- feature-level components;
- feature hooks;
- feature schemas and adapters;
- feature query keys;
- feature-specific server/data contracts.

Organize a feature by product responsibility, then by implementation role when
the group needs further separation. Keep workspace/page entries at the feature
root, or in the existing `workspaces/` pattern for multiple reading surfaces.
Keep tests next to their implementation.

| Folder          | Responsibility                                           |
| --------------- | -------------------------------------------------------- |
| `components/`   | Feature UI below the workspace/page entry.               |
| `hooks/`        | React hooks and query/interaction integration.           |
| `model/`        | Domain types, schemas, policies and pure derived models. |
| `services/`     | Client API/transport integration.                        |
| `repositories/` | Canonical data reads and writes.                         |
| `server/`       | Server orchestration, provider calls and workflows.      |
| `local/`        | Browser persistence, locks and persisted-data migration. |
| `runtime/`      | Runtime stores, selectors and lifecycle agents.          |

Use a product group such as `source/`, `enrichment/`, `memory/`, `editing/` or
`listening/` when it owns a distinct part of the feature. A small product group
may keep its related files together; split it by role when responsibilities
become difficult to follow. Preserve `.server`/`.client` boundaries within
product groups.

Create only folders with current owners and consumers. Do not force every
feature into an identical folder tree or split a coherent group by file count
alone. Existing feature-local `schemas/` directories remain valid owners;
relocation must preserve their contracts and consumers.

Cross-feature consumers use the feature's explicit entry, domain/service
contract, or an explicitly shared feature UI contract such as
`settings/components/AddApiKeyDialog`. A barrel file is not required, and must
not mix server-only modules with client exports. Directory moves preserve state
ownership, public behavior, routes and persistence formats.

Concrete precedents are `src/features/reading` for workspaces, models,
repositories, services and local persistence, and `src/features/reader` for
generic model/runtime/component separation. The same rule is applied to
`daily-reading`, `hanzihome/ai-conversation` and `settings`.

### `src/components/ui`

Owns low-level reusable interactive and visual primitives.

Examples:

- Button;
- Dialog;
- Select;
- Sheet;
- Popover;
- Card;
- Badge;
- Input;
- Checkbox;
- Separator.

This is the only normal source boundary allowed to import Radix/Base UI
primitive packages directly.

Group primitives by their interaction or presentation responsibility:

| Folder        | Existing owners                                                  |
| ------------- | ---------------------------------------------------------------- |
| `actions/`    | Button, IconButton, ActionCard and Chip.                         |
| `forms/`      | Input, selection controls, Label and Field anatomy.              |
| `navigation/` | Breadcrumb and content-panel Tabs.                               |
| `overlays/`   | Dialog, Sheet, DropdownMenu, Popover, Tooltip and FloatingLayer. |
| `display/`    | Typography, Badge, Avatar, IconTile and DataTable.               |
| `layout/`     | Card, PageHeader, Separator and Resizable.                       |
| `feedback/`   | AppLoading, Spinner and QueryErrorCard.                          |

The shared `focus-ring.ts` recipe stays at the UI root because controls across
groups use it. Import the concrete module directly; do not add root forwarding
files or a barrel that combines client and server-compatible primitives.
`components.json` keeps `aliases.ui` at this boundary. Registry output must be
reviewed against the grouped local source before applying it; place additions
in the matching group and update their consumers instead of duplicating an
existing primitive at the root.

Primitive props describe stable visual or interaction contracts:

- `variant`;
- `size`;
- `tone`;
- `density`;
- `placement`;
- `scrollMode`.

A primitive MUST NOT know HanziHome, Notes, Dictionary or Settings business
data.

### `src/components/patterns`

Owns reusable semantic compositions that are larger than a primitive but do not
belong to one feature.

Target examples:

```text
ActionMenu
SettingsMenu
CommandDialog
ResponsiveOverlay
EmptyState
```

Patterns own interaction anatomy and design-system composition. Features supply
labels, data and callbacks.

### `src/components/form`

Owns TanStack Form integration.

Form adapters MUST compose the canonical `src/components/ui` controls. They
MUST NOT establish a parallel visual system.

Do not create a second form framework wrapper without a migration decision.

### `src/components/layout`

Owns the app shell:

- global header;
- sidebar;
- workspace command header;
- breadcrumb;
- shared panel controls.

Layout components may compose patterns and primitives. They do not own feature
business data except route-context composition explicitly assigned to the app
shell.

| Folder        | Responsibility                                                                   |
| ------------- | -------------------------------------------------------------------------------- |
| `header/`     | Header, breadcrumb and profile menu.                                             |
| `navigation/` | Sidebar/mobile navigation, route map, logo and focus guard.                      |
| `scroll/`     | AppScrollViewport, scroll positioning, scroll state and near-viewport detection. |
| `theme/`      | ThemeProvider and the persisted theme contract.                                  |
| `runtime/`    | AppToaster and PWA service-worker lifecycle integration.                         |
| `workspace/`  | Page/section composition, command header and panel controls.                     |

Tests stay next to the corresponding owner. Moving Header or navigation must
not move feature search data, route toolbar registrations or scroll ownership
into those components.

### `src/lib`

Owns infrastructure and framework-agnostic helpers:

- Supabase client factories;
- request helpers;
- logging;
- shared parsers;
- safe storage utilities;
- stable pure utilities.

Do not place feature behavior in `lib` merely to share it.

Use infrastructure groups such as `ai/`, `api/`, `audio/`, `auth/`, `editor/`,
`env/`, `pronunciation/`, `query/`, `schema/`, `security/`, `storage/`, `supabase/`
and `text/`. AI contracts/model catalogs remain separate from provider/data
orchestration in `src/services/ai`. Encryption stays in `security/`; browser
storage adapters stay in `storage/`. The cross-cutting `logger.ts` and `utils.ts`
remain at the root. Directory grouping does not make a server module safe to
import from a client.

### `src/services`

Owns server/data orchestration that spans repositories or external providers.

Services MUST NOT import Client Components.

Group current services by domain: `ai/` owns AI runtime, task routing, prompt
settings, provider calls and API-key persistence; `notes/` owns note data;
`vocab/` owns vocabulary/dictionary data. Preserve each service's exported
contract and existing server-only boundary. Do not split an existing service's
business logic solely to populate subfolders.

### `src/stores`

Owns cross-feature client state only.

Before adding a store, prove the value has multiple non-local consumers or must
survive feature boundaries.

Group stores by the interaction they own: `shell/` for chrome, focus, toolbar,
sidebar and pending navigation; `search/` for global search interaction;
`dictionary/` for lookup, inspector and vocabulary detail interaction;
`notes/` for note tabs and split view. The cross-store migration test remains at
the root. These folders preserve the existing cross-feature state owners and
storage keys; they are not new stores or copies of feature/query state.

### `scripts`

Owns CI/release checks, audits and import tooling.

## 3. Server and client boundaries

- Server Components are the default in App Router.
- Add `"use client"` at the smallest practical interaction boundary.
- Client Components MUST NOT import server-only modules.
- Do not move a page or broad feature tree to the client merely because one
  child needs state.
- Browser APIs and client stores stay below a Client boundary.
- Route handlers validate input and derive trusted identity server-side. Pages and routes read the
  signed-in learner with `requireAuthenticatedRoute` or `getServerSessionUser`
  (`src/lib/supabase/server-session.ts`), which checks the signature of the session token without a
  request. `auth.getUser()` asks Supabase every time; use it only where a session that was ended
  elsewhere must stop working at once: saved API keys and publishing.
- External data and IDs are validated/normalized once at their owning boundary.

### Prerendered shell and hydration

- The `[locale]` and `(app)` layouts read no cookies, headers or session, so pages
  without request data are prerendered. A page that needs the session reads it
  itself; the shell gets the user from the browser session (`QueryProvider`).
- No `loading.tsx` and no Suspense boundary stands above the content of a page. React
  sends long content behind such a boundary as a hidden part of the HTML, and a slow phone
  shows the loading text for seconds although it already has the page.
  `RouteLoadingBoundary` keeps the page that the browser loads in the visible HTML and
  shows the loading text only when the learner opens another page.
- A provider above the pages must not change its context urgently while a page
  hydrates: React hydrates the shell first and the page in small steps after it, but then
  hydrates the page in one blocking task. Apply the first browser-only value in
  a transition (`src/hooks/useClientValue.ts`).
- An agent that runs on every page does not read stored lists, such as saved articles or
  scripts, while the page starts: that takes a slow phone a noticeable moment. If its work
  begins with reading, load its code with `startLate` (`src/lib/start-late.ts`).
- A page that shows a long learner text provides a glyph budget
  (`src/features/reader/components/glyph-budget.tsx`). The first screen arrives
  complete; later texts stay plain, at the same anchors and font size, until the learner
  comes near them.
- Content that can also open in the browser, such as a lesson tab, is wrapped in the
  `LongView` of the same file. The server's HTML still holds every block. In the browser
  only the blocks on screen are complete at the first paint; a `DeferredBlock` shows a light
  stand-in with the same text and anchors until the learner comes near it.
- Content that waits has an estimated height: text gets taller with its Pinyin. Move to an
  element with `scrollAppContentToElement`, which jumps over such content, completes what it
  brings on screen and then puts the element in its place.

### Lesson pages

- Every textbook lesson has an address of its own, such as `/hsk/doc-hieu/4`, and its page is
  built with the deployment, so the CDN answers without running a function.
  `src/lib/textbook-address.ts` owns these addresses and turns older `?lesson=4` links into
  them; `resolveTextbookPage` finds the lesson, or answers not found.
- The open tab is part of the query, because the browser switches tabs by itself. A page that
  is loaded with a tab is rewritten to `/hsk/doc-hieu/4/vocab` (`next.config.ts`). That page is
  rendered when it is first asked for after a deployment, and kept.
- While Vercel renders that page, `usePathname` gives `/hsk/doc-hieu/4%2Fvocab`. In the browser
  and with `next start` it gives the address of the lesson. React keeps the attributes that the
  server drew, so markup that depends on the path compares `textbookPath(pathname)`.
- What a prerendered page shows for the query is read with `src/hooks/useAddressQuery.ts`.
  `useSearchParams` would leave everything up to the nearest Suspense boundary out of the
  page, and without such a boundary the build fails.
- `<Link>` fetches a prerendered page completely as soon as it is visible. Turn that off with
  `prefetch={false}` for lists of lessons.
- A text opens at the passage that the learner left. The app learns the position of the
  signed-in learner seconds after a slow phone shows the text, so the device also keeps the
  passage of the text that was read last (`src/features/reader/runtime/reading-place.ts`).
  Scripts in the HTML of a text go there first; the app takes over at the same place. The
  sign-in page forgets it.

### Content the browser keeps

- Learner content that only changes with a deployment is requested through
  `versionedContentUrl` (`src/lib/content-version.ts`) and answered with
  `shippedContentJson` (`src/lib/api/shipped-content.ts`). The browser keeps such an
  answer for good; the next deployment asks under a new address. Answers with
  account data use `privateNoStoreJson`.
- A dynamic page that is the same for every learner exports
  `unstable_dynamicStaleTime`, so reopening it within that time needs no request.
  Never add it to a page that reads the session, and do not set
  `experimental.staleTimes`: both would show an old account state.
- An address change for data the page already holds (a tab, a grammar point) uses
  `window.history.pushState`; `useSearchParams` follows it without a request.

### Opening without a network

- The service worker (`public/sw.js`) keeps opened study pages, the home page, the
  files they load and played lesson audio. Online the server always answers; a saved
  page only stands in when it cannot be reached or stays silent for three seconds.
- Name a page to `savePageForOffline` only if the server renders it without learner
  data; `studyResumeHref` lists those pages. The sign-in page removes saved pages.
- The installed app starts at the home page and continues with the lesson that was open last.
  `STUDY_START_SCRIPT` (`src/components/layout/shell/study-start.ts`) goes there before the
  home page is drawn. On a home page from the saved copies, which the service worker marks with
  `data-saved-page`, `StudyResumeAgent` first looks whether the lesson can be opened.
- Without a network every link loads a whole page. What happens once per start of the
  installed app is remembered in `sessionStorage`, not in a ref or a module.
- An expired session that cannot be renewed yet is still the learner's, although
  Supabase reports none. Only `getClientSessionUser` tells this apart from a sign-out.
  Until it is renewed, `fetchAsLearner` makes direct Supabase requests fail: sent as a
  visitor they would return empty lists, which look like lost data.
- `QueryProvider` loads failed queries again once the connection or the session is back.

### Practice records on several devices

- Vocabulary grading, shadowing ratings, positions and scripts, and listening playlists stay
  in browser storage, the copy the UI reads and writes; `src/features/personal-learning/sync`
  keeps the server rows equal to it. It never polls: it fetches on opening, reconnecting and returning, and
  sends after a pause or when the page is hidden.
- A write names the revision it builds on. After a lost race the sync reads, merges and
  writes again, so a merge must not depend on order and must keep what one side lacks.
- What the app saves by itself must not beat what a learner did on another device: an
  opened video does not move its resume position, captions never replace a pasted script.
- A new record kind needs a node id in `learning-sync.schemas.ts` and a source in
  `learning-sync-sources.ts`.

## Installed dependency authority

For framework and library behavior, inspect the lockfile/installed version,
local source, installed exported types and version-matched documentation before
the semver range in `package.json` or remembered APIs. Generic or latest
upstream examples do not override the installed contract.

## 4. State ownership matrix

One value has one authoritative owner:

| State                             | Owner                          |
| --------------------------------- | ------------------------------ |
| Route, deep link, browser history | Next.js route/search params    |
| Remote cached data                | TanStack Query                 |
| Form input and validation         | TanStack Form                  |
| Small transient UI state          | local React state              |
| Cross-feature preference          | existing scoped TanStack Store |
| Derived filters/options/counts    | pure calculation               |
| Browser persistence               | versioned storage adapter      |

Do not mirror Query/Form/Store/route state into local state without an explicit
editable-draft or external bridge contract. Do not synchronize two owners
bidirectionally, use effects for pure derivation, or repair rendering with
timeouts, random keys or force-render. Broad cache invalidation must not hide
unclear ownership. Loading, empty and error states remain distinct.

Every state-writing effect must synchronize a real external system,
subscription or imperative bridge and be idempotent: repeating the same
authoritative inputs cannot keep producing state changes. Browser persistence
uses versioned schemas and safe parsing/migration at its owning boundary.

## 5. Extraction rules

Extract a reusable component when:

- the same interaction anatomy exists in at least two meaningful consumers;
- accessibility behavior should be centralized;
- styling drift already exists;
- the component has a stable semantic name;
- feature-specific data can remain outside the component.

Keep code local when:

- it is a one-off product composition;
- extraction would require many boolean props;
- the contract is still changing;
- the shared name would be generic and meaningless;
- reuse is only visual coincidence.

### Size and responsibility limits

Lint enforces two hard limits (blank lines and comments excluded): a source file
at most **800 lines** (`eslint/max-lines`) and a function or component at most
**300 lines** (`eslint/max-lines-per-function`). Tests, fixtures, generated types
and declarative data modules (API registry, pinyin dictionary, lesson schema)
are exempt. There is no baseline: every other source file must pass, so a change
that crosses a limit is split in the same change instead of being exempted.

Split before reaching the hard limits. Treat these as review triggers:

- a component over ~200 lines, or one that renders several unrelated views
  (tabs, modes, dialogs): extract each view into a sibling component file;
- more than ~8 `useState`/`useEffect` in one component: move a coherent slice of
  state and its effects into a feature hook (`use<Feature><Concern>`), or a
  reducer when transitions depend on each other;
- a file mixing UI with pure data shaping: move the pure functions to a
  `*-utils.ts`/`*-model.ts` sibling and test them directly.

A split keeps behaviour, props, exports and state ownership identical; it is a
structural change, not a redesign. Keep the original module as the stable entry
point (re-export moved pieces when external consumers import them), so callers
and tests do not churn.

## 6. Naming

Prefer responsibility names:

```text
ProfileSettingsMenu
GlobalSearchDialog
LessonReadingSettings
ActionMenuItem
```

Avoid:

```text
Wrapper
Container
Common
BaseItem
GenericComponent
```

unless the term is genuinely the domain concept.

## 7. Change procedure

Before moving a file or changing a shared API:

1. Search all consumers.
2. Identify server/client boundary impact.
3. Identify styles and behavior owned by callers.
4. Classify the change as additive or breaking.
5. Add a compatibility path when migration cannot be atomic.
6. Migrate by surface, not repository-wide replacement.
7. Verify affected consumers/interactions using the tier defined in root
   `AGENTS.md`; shared migrations and breaking contracts require the full gate.

## 8. Responsibility and test boundaries

Use the existing owner and feature placement. Repeated logic alone does not
authorize a shared layer, new hook or wider refactor.

| Owner            | Responsibility and proof                                                                                                                                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI component     | Render semantic/locale/loading/error/disabled/focus/keyboard states and callbacks. Keep fetch, scoring, domain grouping and autosave pipelines with their existing owners. Test visible behavior and interaction.           |
| Workspace        | Compose existing hooks, UI and route props without an editable copy of Query/Form state. Focused integration proves event → owner → result.                                                                                 |
| Pure utils/model | Input → output rules for grading, filtering, ordering, segmentation, snapshots, export and timing policy. No React, fetch, storage or timer scheduling. Expected outputs are independent of the implementation.             |
| Hook             | Query/Form subscriptions, lifecycle, debounce/flush, ordering and cleanup. Call pure rules and I/O owners; test actual callbacks with Query, timers and deferred requests, including mounted effects/cleanup when required. |
| API/service      | Endpoint, method, headers, payload and runtime response/error contract. No toast/navigation or converting failure to success. Test transport, auth, owner, cancellation and malformed responses.                            |
| Route/repository | Trusted identity, role, parent and revision checks; canonical database/provider reads and writes. Controlled HTTP and local SQL/RLS tests prove their respective boundaries.                                                |
| Local/runtime    | Durable commit/replay, locks, generations, selectors and adapters. Test races, quota, restart, stale acknowledgements and resource disposal without a competing owner.                                                      |

Preserve routes, formats, source IDs/offsets, learning semantics and authoritative
generated/schema/domain types. A utility test is sufficient only when it can
reproduce the failure; use hook, API, database or rendered integration proof for
ordering, authorization, persistence and wiring. Do not mirror the algorithm in
the test or infer correctness from test count.

## 9. Performance evidence

Identify the trigger, affected owner and measured dimension before optimizing.
Measure CPU, React commits, DOM/mount work, HTTP/payload, database work and
retained resources separately.

| Change                              | Claim it can support                                                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Extract utils/hook/UI               | Better testability and ownership; extraction alone does not reduce owner renders or create a memo boundary.                                  |
| `memo`, narrow selector, skip no-op | Less commit/subscriber work when props or selected values are stable. Own state/context still updates; prove the actual trigger and commits. |
| `useMemo` / `useCallback`           | Calculation/reference reuse; neither prevents the owner from rendering. Verify dependencies and callers.                                     |
| Debounce, TTS prepare, batching     | Fewer requests/writes or lower latency; input renders may remain. Preserve latest intent, cancellation and retry.                            |
| Pagination / bounded rendering      | Less DOM/mount work; owner triggers, full-list network and memory may remain. Preserve completeness, filtering and selection.                |
| Stable keys / cleanup               | Preserve identity, avoid remount or release resources. Do not hide stale state with a key; retain intentional auth-owner retirement.         |
| Deferred/transition/lazy loading    | Change scheduling or initial load; total CPU/interaction commits may remain. Measure the claimed metric.                                     |

Record source SHA/diff, toolchain, mode/device/viewport, real or synthetic fixture
and cold/warm controls for comparisons. Use at least five flow samples; pure
utility timing needs warm-up and enough samples for any reported percentile.
Dev/mock Profiler evidence does not prove production Web Vitals, and an ordinary
production build may not provide React profiling callbacks. Keep optimizations
with a protected invariant and demonstrated benefit; report changes within
noise as no demonstrated improvement.

Measure memory after close/unmount and intentional cache expiry. A warmed cache
or hidden mounted tab alone does not prove a leak. Never evict pending intents
to meet a budget. Server/provider volume checks use authorized isolated/local
fixtures; mock timings do not prove production user capacity or authorize a
production load test.

Profiling is manual when the task requires it; it is not part of automatic CI
or `npm run check`.
