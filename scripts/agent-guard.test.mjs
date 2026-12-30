import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { decide } from "./agent-guard.mjs";

const bash = (command) =>
 decide({ tool_name: "Bash", tool_input: { command } })?.decision ?? "allow";

describe("agent guard", () => {
 it.each([
  "npx supabase db push",
  "cd supabase && npx --no-install supabase db push --linked",
  "supabase db reset --linked",
  "git push --no-verify",
  "git commit -m 'x' --no-verify",
 ])("refuses %s", (command) => expect(bash(command)).toBe("deny"));

 it.each([
  "git push -u origin main",
  "git -C /repo push --force",
  "npm run check && git commit -m 'done'",
  "HUSKY=0 git commit -m x",
  "bash -c 'git push'",
  "git worktree add ../copy",
  "git reset --hard HEAD~1",
  "git checkout -- src",
  "git restore .",
  "git clean -fd",
  "gh pr create --draft",
  "npm run voice-pack:upload",
  "node scripts/voice-pack/upload-voice-pack.mjs",
  "npx supabase migration up --linked",
  "psql $DATABASE_URL",
  "vercel --prod",
  "vercel",
 ])("asks before %s", (command) => expect(bash(command)).toBe("ask"));

 it.each([
  "npm run check",
  "git status && git diff",
  "git log --grep push",
  "git merge-base main HEAD",
  "git switch -c feature main",
  "git worktree list",
  "git stash list",
  "npx supabase start",
  "npx supabase db reset",
  "npx supabase test db --local",
  "docker exec -i supabase_db_chines-app psql -U postgres",
  "psql -h 127.0.0.1 -p 55622",
  "vercel ls",
  "grep -rn 'git push' docs",
  "cat <<'EOF' > note.md\ngit push\nEOF",
 ])("lets %s run", (command) => expect(bash(command)).toBe("allow"));

 it("asks before a connector writes to the project and before a worktree", () => {
  const tool = (name) => decide({ tool_name: name, tool_input: {} })?.decision;
  expect(tool("mcp__supabase__execute_sql")).toBe("ask");
  expect(tool("mcp__some-id__apply_migration")).toBe("ask");
  expect(tool("EnterWorktree")).toBe("ask");
  expect(tool("mcp__supabase__list_tables")).toBeUndefined();
 });

 it("is registered for every tool it decides about and answers in the hook format", () => {
  const settings = JSON.parse(
   readFileSync(new URL("../.claude/settings.json", import.meta.url), "utf8"),
  );
  const [entry] = settings.hooks.PreToolUse;
  for (const name of ["Bash", "EnterWorktree", "mcp__supabase__execute_sql"]) {
   expect(name).toMatch(new RegExp(`^(?:${entry.matcher})$`, "u"));
  }
  expect(entry.hooks[0].command).toContain("scripts/agent-guard.mjs");

  const output = execFileSync(
   process.execPath,
   [fileURLToPath(new URL("agent-guard.mjs", import.meta.url))],
   {
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "git push" } }),
    encoding: "utf8",
   },
  );
  expect(JSON.parse(output).hookSpecificOutput.permissionDecision).toBe("ask");
 });
});
