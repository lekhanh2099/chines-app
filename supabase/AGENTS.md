# Supabase instructions

The repository root `AGENTS.md` remains authoritative.

- Every schema, policy, grant, function, trigger, or index change is a timestamped migration.
- State the exact local, branch, staging, or production target before applying a migration.
- Inspect migration drift, existing-row safety and lock/rewrite risk on populated tables before
  approval. Choose one executable rollback or forward-fix strategy and its forward verification.
- Handle existing rows and nullability before enforcing constraints. Prefer additive/backfill/enforce
  sequencing for populated tables; use transactions where partial application would be unsafe.
- Resolve identity from `auth.uid()`/server session; never trust a client owner ID.
- Verify ownership/editability and parent-child relationships inside policies, functions, or server routes.
- Stable IDs and foreign keys must cover editable parent-child relationships. Indexes must support
  the affected foreign-key, filter, order and policy predicates.
- Enable RLS where user data exists; grants must not bypass intended policy/RPC boundaries.
- Security-definer functions must set a safe search path and validate ownership.
- Normal node edits must not delete/reinsert child arrays.
- Multi-step destructive bulk operations require an explicit transaction and separately named action.
- After a migration, refresh `src/types/supabase.generated.ts` and affected Zod/API contracts.
  Schema/RLS/RPC or generated-contract changes require the full repository gate and relevant
  database checks; static checks alone do not prove a live environment.
- Report the environment actually touched. Production application, schema, auth, RLS, or data
  mutation requires explicit confirmation.
- The database holds learner data only; shared content is checked-in JSON
  ([ADR 0001](../docs/adr/0001-shared-content-and-learner-data.md)). Do not add a table for
  lessons, words of books or radicals. A learner row names its content by id, without a foreign key
  to content.
- `hanzihome_vocab_items`, `hanzihome_words` and `hanzihome_radicals` are retired: the app neither
  reads nor writes them. Keep them unchanged until the owner confirms their removal.
- The project runs on the Free plan: 500 MB of database, a pause after a week with little activity
  and no automatic backups. Estimate the growth of a new table, and take a
  [copy](../docs/architecture/current-system.md#backup-and-restore) before a change to existing
  learner rows.

Migration review records the precedent/invariant, migration path, exact target and drift,
existing-row/nullability and lock risk, authorization/ownership and affected read/write contracts,
chosen rollback or forward-fix, and forward verification. Stop before mutation when target,
authorization, strategy or existing-row impact is unclear. Read-only review reports inspected
evidence without applying changes; credentialed probes are explicit live operations.
