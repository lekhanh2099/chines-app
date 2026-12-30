# Antigravity and Codex Desktop

This file is for Antigravity only. Claude Code, Codex and other agents do not choose a mode here;
they follow the request and the root [`AGENTS.md`](../../AGENTS.md).

The developer decides who executes: Antigravity writes a plan that Codex Desktop carries out, or
Antigravity edits the source itself.

## Mode 1 — Handoff to Codex Desktop

- **Trigger**: the user asks for a handoff plan ("lập plan", "handoff", "bàn giao Codex", "viết
  plan", a task created in Control Center), or a complex feature/refactor is meant for delegation.
- **Action**:
  1. Inspect the codebase read-only and locate the root cause.
  2. Write the implementation plan to `~/Documents/AI-Handoffs/chines-app/<TASK-ID>.md` with Task
     ID, Project Path, Revision, Status `APPROVED_FOR_CODEX`, Branch, Scope, Steps and Verification
     commands.
  3. **Do not edit source files.** Tell the user:
     "Kế hoạch đã được lưu tại `~/Documents/AI-Handoffs/chines-app/<TASK-ID>.md`. Bạn hãy mở Solo AI
     Control Center tại **http://localhost:3100** và bấm **Bàn giao sang Codex** để Codex Desktop
     thực thi nhé!"

## Mode 2 — Direct edit

- **Trigger**: the user asks for a quick fix, a prototype or debugging, or tells Antigravity to code
  directly ("sửa trực tiếp", "code luôn đi", "sửa giúp tôi tại đây").
- **Action**: explain the root cause, make the edits, then run targeted tests and check for
  regressions.

## When the mode is not clear

A request that already says what to do needs no question about the mode. Ask only when the user
reports a problem without saying what they want done ("Có vẻ đang có bug nè...", "Tính năng này bị
lỗi..."):

1. Inspect read-only and explain the root cause.
2. Ask: _"Tôi đã tìm ra nguyên nhân bug. Bạn muốn tôi (1) Lập plan bàn giao sang Codex Desktop qua
   Control Center (http://localhost:3100) để làm việc độc lập, hay (2) Sửa trực tiếp ngay tại đây
   luôn?"_
