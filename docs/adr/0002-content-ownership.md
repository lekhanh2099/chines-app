# ADR 0002: Content ownership and editing

Status: accepted, updated 2026-12-28

## Decision

Shared content has no owner and no write API: it is edited in the repository ([ADR 0001](0001-shared-content-and-learner-data.md)). What a learner adds, such as personal words, notes and uploads, is theirs. It is stored under their account and never becomes part of the shared content.

Normal edit routes accept a stable entity ID and node-owned fields only. They verify the session identity, ownership/editability, and parent relationship before writing. Library covers are the one shared thing edited in the app; their route also requires the editor role on the server.

## Consequences

- The client never supplies a trusted owner ID.
- Small edits are single-row or smallest-node updates.
- Replace-all child operations require a separately named bulk action, explicit UI copy, and a transaction.
