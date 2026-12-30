# TypeScript and runtime contracts

The prohibitions are in the root [`AGENTS.md`](../../AGENTS.md#5-typescript-and-runtime-contracts).
This file explains how to choose a type, when Zod applies and what to do when types conflict.

TypeScript is the primary static contract. Zod is the runtime-boundary contract, not a replacement
for ordinary TypeScript modeling.

## Authoritative types

Before defining or changing a boundary type, inspect in this order:

1. generated DB/API contract;
2. existing Zod schema;
3. existing service/query/store/form/domain contract;
4. installed library-exported type;
5. verified runtime boundary.

Use indexed access, `ComponentProps`, `Parameters`, `ReturnType`, generated Supabase helpers and
library-owned types instead of redeclaring an existing contract.

## Zod usage

Use Zod for values that cross an actual runtime trust boundary, including:

- external JSON/API responses;
- request payloads;
- localStorage/persisted browser data;
- environment/provider/file input;
- database content when generated/static typing is insufficient at runtime.

Do not create a Zod schema or internal parser to conceal a type mismatch or manufacture a DOM type,
callback type or component prop contract.

## Unions and `unknown`

New or modified owned TypeScript must not introduce new union types or introduce or propagate
`unknown`. Preserve authoritative existing contracts outside the requested change; do not expand them
or create a compatibility union. Reuse the generated/schema/domain/library owner rather than
inventing a new shape.

If an external/library boundary forces `unknown`, a new union, assertion, coercion, parser or
public-contract change, stop before implementing a workaround. Explain the exact conflicting types,
authoritative owner, cause and minimum correct contract change. Do not replace the conflict with
`any`, a cast, a weakened type or changed compiler/validation settings.

## What the guard proves

`scripts/check-source-standards.mjs` checks machine-detectable rules including unsafe explicit `any`,
unconstrained Zod escape hatches, assertions, non-null assertions, suppressions and client/server
imports. It does not detect every new union or propagation of `unknown`; a passing guard does not
replace the scope/type diff review. Existing out-of-scope source is not authorization to introduce a
prohibited construct.
