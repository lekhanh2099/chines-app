<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# chines-app — Repository Agent Contract

Repository-wide engineering rules for AI agents and contributors. A more specific `AGENTS.md`
overrides this file for its subtree.

Authority order: (1) explicit user requirements; (2) nearest applicable `AGENTS.md`, then this root
contract; (3) generated types, installed documentation, local contracts and source; (4) repository
skills and domain documentation; (5) vendor or generic guidance.
Local repository truth always overrides remembered framework/library behavior.

Antigravity only: choose between a Codex handoff and a direct edit with `docs/agent/antigravity-codex.md`.

## 1. Load only relevant instructions

Read the nearest nested `AGENTS.md` for each target file, the implementation, direct consumers and
the closest local precedent. Do not reread unchanged instructions already loaded in the task.

Load a skill only for its matching task:

- state/query/cache ownership, feature boundaries, server/client architecture, or a requested
  CPU/render/network/resource performance investigation:
  `.agents/skills/frontend-feature-workflow/SKILL.md`;
- UI design, implementation or interaction review: `.agents/skills/frontend-ui-system/SKILL.md`;
- HanziHome content loading, rendering, generation or import:
  `.agents/skills/hanzihome-content-editing/SKILL.md`;
- requested HanziHome regression/coverage review: `.agents/skills/hanzihome-test-review/SKILL.md`;
- Supabase migration, RLS, generated types or drift:
  `.agents/skills/hanzihome-supabase-migration/SKILL.md`.

Skills are not prerequisites for each other: when a task spans domains, select each relevant skill
directly. Copy-only changes, isolated test additions and isolated fixes that preserve architecture
use the relevant contract and source without a UI or general workflow skill.

Canonical details by concern; load only the affected sections:

- architecture/state, test boundaries, performance evidence: `docs/architecture/frontend-structure.md`;
- UI semantics/ownership: `docs/ui/component-contracts.md`;
- component existence/status: `docs/ui/component-inventory.md`;
- theme/palette: `docs/ui/theme-contract.md`; rendered UI evidence: `docs/ui/ui-verification.md`;
- navigation, locale or interface copy: `docs/architecture/i18n.md`;
- high-risk work: `docs/agent/risk-confirmation.md`;
- changing a skill, or using a vendor skill: `docs/agent/skill-maintenance.md`. A vendor skill never
  authorizes a new cache, dependency, abstraction or wider refactor.

## 2. Verified project truth

- Package manager: npm `12.2.0` (`packageManager` in `package.json`). Change dependencies with that version (`npx npm@12.2.0 install …`); a lockfile written by another npm fails `npm ci` in CI.
- Runtime: Node.js 24 (`engines.node`, `.nvmrc`, CI; Vercel builds with the `engines` major).
- Framework: Next.js App Router; its version-matched docs are under `node_modules/next/dist/docs/`.
- UI: React, TypeScript, Tailwind CSS 4, local shadcn-style components. `src/components/ui/**` is the
  design-system primitive boundary; local component source is authoritative.
- Data/state: Supabase, TanStack Query/Form/Store, Zod.

## 3. Repository boundaries

Directory and state ownership: `docs/architecture/frontend-structure.md`. Global invariants:

- Route pages stay thin. Feature behavior stays in its feature.
- Shared code must not import feature implementation code, nor Client Components server-only modules.
- External/untrusted data is validated or normalized at its owning boundary.
- Shared content is checked-in JSON; Supabase holds learner data that names the content by id
  ([ADR 0001](docs/adr/0001-shared-content-and-learner-data.md)). Decide for every new value which
  side it belongs to, and never renumber content ids.
- This repository is public. Learner data, database copies and secrets never enter source, fixtures,
  logs, pull requests or CI artifacts.
- Generated files are not edited manually unless the generator contract is understood.
- Do not create a new global architecture layer without proving the current model cannot express the requirement.
- One value has one authoritative state owner; do not introduce a second owner.

## 4. UI component boundary

- Feature/layout code uses project components before custom controls.
- Primitive-library imports from `radix-ui`, `@radix-ui/*`, or `@base-ui/react*` belong inside
  `src/components/ui/**` or a documented integration adapter.
- Application headings/body/captions use `Typography`. HanziHome learner content uses its
  feature-owned Hanzi/Pinyin/translation typography, never as a generic badge, pill or surface wrapper.
- Loading states use the shared `AppLoading` (`src/components/ui/feedback/app-loading.tsx`) for route,
  page, section and inline loading, or `Spinner` for compact pending button icons. Do not create
  `*Skeleton*` components, `animate-pulse` placeholder boxes, or per-route skeleton `loading.tsx` files.
- Component selection, visual `className` ownership and accessibility behavior follow
  `docs/ui/component-contracts.md`. Features must not repair primitive visuals or create a parallel
  component system.

## 5. TypeScript and runtime contracts

TypeScript is the primary static contract; Zod validates values that cross a runtime trust boundary.
Before changing a boundary type or a schema, or when types conflict, read
`docs/architecture/typescript-contracts.md` (lookup order, Zod usage, stop conditions).

- Reuse the authoritative generated/schema/domain/library type instead of redeclaring it.
- New or modified owned TypeScript must not introduce new union types or introduce or propagate
  `unknown`. If a library or external boundary forces one, or forces an assertion, coercion, parser
  or public-contract change, stop and explain the conflict before writing a workaround.
- Never introduce explicit `any`, unconstrained `z.any()`/`z.unknown()`, type assertions (`as`,
  angle-bracket, chained/double), non-null assertions, TypeScript suppressions or TypeScript-related
  ESLint disables. Do not weaken compiler or validation settings.
- Never add fake guards/normalizers/coercion to hide an internal mismatch, or fallback/optional
  fields only to silence TypeScript.
- When types conflict, fix the authoritative owner/query/schema/service/store/caller. Do not widen a
  correct shared contract to accommodate an incorrect consumer.
- `scripts/check-source-standards.mjs` finds only part of this, so review the type diff as well.
  Existing out-of-scope source is not authorization to introduce a prohibited construct.

## 6. Working method

Use `CONTRIBUTING.md` for request intake, evolving requirements, task readiness,
acceptance-to-evidence mapping and completion. Derive and maintain the current brief from the
conversation and repository evidence; the user need not supply a formal prompt. For chat/session
handoff, lifecycle, checkpoint-based plans, tool adoption or a workflow pilot, read
`docs/agent/solo-ai-engineering-workflow.md`. Its tool and pilot proposals do not authorize
installation, publication or production actions.

### Branches and checkouts

Agents work only in the main checkout of this repository, on a branch created from `main` or on the
branch the owner names. Never create, use or work inside a git worktree (including
`.claude/worktrees/**` or any app-created worktree) without the owner's explicit permission for that
task. If a session starts inside a worktree, stop and ask before editing; with no permission, move to
the main checkout. Ask before switching the main checkout away from the branch it is on.

### Workflow tiers

Use the smallest verification tier that can falsify the change:

- **Fast path**: one local owner, targeted lint/type/test or direct reproduction.
- **Subsystem path**: feature/shared additive contract, targeted checks plus affected consumers/states.
- **Full path**: dependency/schema/public API/persisted state/shared migration/multi-surface/release work, ending with `npm run check`.

This is the canonical tier definition. Skills and domain docs add the evidence their domain needs;
they do not require the full gate merely because an application file changed. Read-only review does
not authorize live probes or mutations.

Regression work reproduces the failure before or alongside the change and adds the smallest
deterministic test that proves the invariant. For UI claims, source inspection is insufficient: render
and use the affected viewport/state when the environment supports it.

Clean code is a mandatory completion criterion: audit the full diff for scope, authoritative types,
existing ownership and meaningful regression coverage. Do not leave speculative abstractions, unused
symbols, debug code, commented-out implementations, temporary migration scaffolding or
safety-critical TODOs. Never weaken types, schemas, tests or gates to obtain a pass. Preserve
unrelated user changes and report out-of-scope blockers instead of cleaning them up.

### Commits and pull requests

- Ask the owner before every commit, push, pull request and merge; approval already given for that
  step counts. Unfinished work stays uncommitted for the owner, who commits manually.
- Offer a commit only for a finished feature, when its acceptance criteria and required checks pass:
  **one commit per feature** on the feature branch (squash subagent commits first; no WIP, fixup or
  merge commits). Pull requests are squash-merged so `main` gains one commit per PR.
- Fix what the `pre-push` hook reports; do not bypass a hook with `--no-verify`.
- Open pull requests as **draft** and mark them ready once, when the work is complete and pushed.
  What each state runs, and what runs on `main`: `CONTRIBUTING.md`, "Pull requests and CI".

## 7. Risk and confirmation

Read `docs/agent/risk-confirmation.md` for high-risk work. STOP AND CONFIRM before unapproved:

- DB schema/RLS/auth/production-data mutation;
- dependency installation/removal or major upgrade;
- breaking public API/route/persisted-state changes;
- destructive Git operations, merge or production deployment;
- deleting code whose reachability/data compatibility is uncertain.

Routine reversible choices resolved by repository evidence do not require confirmation. Preserve
authorization already given; do not ask for confirmation merely to avoid investigation.

### Database and secrets

- The local `.env` points at the live Supabase project. Never write to its database or Storage, apply
  a migration to it, or run `supabase db push`, `supabase db reset --linked` or
  `npm run voice-pack:upload` unless the owner approved that exact target.
- Try SQL, migrations and write tests on a local Supabase stack (`supabase/AGENTS.md`). Checks need no
  real key: use placeholders, as `ci.yml` does. Do not open `.env` or print a key.
- In Claude Code, `scripts/agent-guard.mjs` refuses or asks before such commands. Other agents have no
  such hook, and a command it lets through is not thereby approved.

## 8. Verification and completion language

The self-check is `npm run check`, the full quality gate: run it for full-path completion, before
merge and for release preparation. Use targeted checks during implementation; the full gate is not a
pre-commit hook or the first feedback loop for a small edit.

Do not report a check as passed unless it actually ran. State the rendered viewport/state for visual
claims, and say directly when the environment cannot execute a required check.

Keep the handoff proportional to the change: what changed and why, precedent and files, checks
actually run, remaining limitations, and any new file, abstraction, dependency or contract. Add
owner/data flow for architecture work, rendered states for UI claims, and target/data impact/rollback
for database work. A small fix needs no empty reporting template.
