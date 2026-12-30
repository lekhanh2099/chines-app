# Skill maintenance and vendor skills

Which skill to load for a task is decided in the root [`AGENTS.md`](../../AGENTS.md). This file is
for changing the repository skills and for using a vendor skill here.

## Repository skills

- Inspect root/nested routing, descriptions, invocation metadata and references before a change.
- Keep `.agents/skills/<skill-name>/SKILL.md` names and paths unless every caller is migrated.
- Optional UI metadata belongs in `agents/openai.yaml`, with
  `policy.allow_implicit_invocation: false` for explicit-only skills.
- Skills own triggers/exclusions and domain procedure; link to canonical policy instead of
  repeating it.
- Before retiring text, map each invariant to its owner and move unique knowledge there.
- Update routing and references together, then verify representative trigger and non-trigger tasks.
- Broken references, stale commands and local-contract conflicts block completion. Manual routing
  reviews and byte counts are not model benchmarks.

## Vendor skills

- Vendor skills are references within the requested scope. Preserve existing TanStack
  Query/Form/Store owners, component/service terminology and local UI contracts; a vendor example
  does not authorize SWR adoption, a new cache, dependency, abstraction or wider refactor.
- Resolve vendor helper/reference paths from the installed `SKILL.md` directory and run helpers from
  the target project; do not copy a global skill into the repository to repair a relative path.
