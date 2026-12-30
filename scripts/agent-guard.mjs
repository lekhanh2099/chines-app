// PreToolUse hook of Claude Code (.claude/settings.json). The local .env points at the real
// database and this repository is public, so commands that publish, touch that database, make a
// worktree or throw work away stop here first: "ask" waits for the owner, "deny" never runs.
// It catches ordinary commands by their text. It is a reminder with teeth, not a sandbox.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const git = (subcommand) =>
 new RegExp(`^git(?:\\s+-[cC]\\s+\\S+|\\s+--?[a-z][\\w=./-]*)*\\s+${subcommand}`, "u");

/** The first match wins, so every "deny" stands before the "ask" that would also match. */
const COMMAND_RULES = [
 ["deny", /^git\b.*\s--no-verify\b/u, "Hook của repo không được bỏ qua (--no-verify)."],
 [
  "deny",
  /^supabase\b(?=.*\sdb\s+push\b)(?!.*\s--local\b)/u,
  "Lệnh này đổi schema của database thật.",
 ],
 [
  "deny",
  /^supabase\b(?=.*\sdb\s+reset\b)(?=.*\s--(?:linked|db-url)\b)/u,
  "Lệnh này xóa dữ liệu của database thật.",
 ],
 [
  "ask",
  /^supabase\b.*(?:\s--(?:linked|db-url|project-ref)\b|\s(?:link|migration\s+repair|functions\s+deploy|secrets\s+(?:set|unset)|config\s+push)\b)/u,
  "Lệnh này chạm project Supabase thật.",
 ],
 [
  "ask",
  /voice-pack:upload\b|^node\b.*upload-voice-pack\.mjs/u,
  "Lệnh này ghi vào Storage của Supabase thật.",
 ],
 [
  "ask",
  /^(?:psql|pg_restore)\b(?!.*(?:127\.0\.0\.1|localhost))/u,
  "Lệnh này có thể chạm database thật.",
 ],
 [
  "ask",
  /^vercel\b(?!\s+(?:ls|list|inspect|logs|whoami|help|--version|--help)\b)/u,
  "Lệnh này có thể deploy hoặc đổi cấu hình production.",
 ],
 ["ask", git("worktree\\s+add\\b"), "Repo này không dùng worktree khi chủ repo chưa cho phép."],
 ["ask", git("(?:commit|push|merge)(?=[\\s'\"]|$)"), "Commit, push và merge cần chủ repo đồng ý."],
 [
  "ask",
  /^gh\s+(?:pr\s+(?:create|merge|ready|close)|release\s+create|workflow\s+run)\b/u,
  "Lệnh này công bố thay đổi lên GitHub.",
 ],
 [
  "ask",
  git(
   "(?:reset\\s+(?:.*\\s)?--hard|clean\\s+(?:.*\\s)?-\\w*f|branch\\s+(?:.*\\s)?-D|stash\\s+(?:drop|clear)|restore\\b|checkout\\s+(?:.*\\s)?(?:--\\s|\\.(?:\\s|$)))",
  ),
  "Lệnh này có thể xóa thay đổi chưa commit.",
 ],
];

const TOOL_RULES = [
 [/^EnterWorktree$/u, "Repo này không dùng worktree khi chủ repo chưa cho phép."],
 [
  /^mcp__.*__(?:execute_sql|apply_migration|(?:create|delete|merge|rebase|reset)_branch|deploy_edge_function|create_edge_function_secret|run_notebook|(?:pause|restore)_project)$/u,
  "Công cụ này có thể ghi vào database hoặc project thật.",
 ],
];

/** The separate commands of one shell line, without the wrappers that hide the program's name. */
export function commandsOf(source) {
 return source
  .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\n|$)/gu, " ")
  .replace(/(\s(?:-m|--message|--title|--body)[\s=]*)("(?:\\.|[^"\\])*"|'[^']*')/gu, "$1TEXT")
  .replace(/\\\n/gu, " ")
  .split(/&&|\|\||[;|&\n()`]/u)
  .map((part) => {
   let command = part.trim().replace(/\s+/gu, " ");
   for (let previous = ""; previous !== command;) {
    previous = command;
    command = command
     .replace(
      /^(?:(?:sudo|command|exec|time|env|then|do|else|\{|npx|npm exec|bunx)(?: -{1,2}[\w-]+)* |[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\S*) )/u,
      "",
     )
     .replace(/^-- /u, "")
     .replace(/^(?:ba|z)?sh -\w*c ["']/u, "")
     .replace(/^(?:\S*\/)?(git|gh|supabase|vercel|psql|pg_restore|node)(?= |$)/u, "$1");
   }
   return command;
  })
  .filter(Boolean);
}

/** The decision for one tool call, or null when the call needs no attention. */
export function decide({ tool_name: tool = "", tool_input: input = {} }) {
 const toolRule = TOOL_RULES.find(([pattern]) => pattern.test(tool));
 if (toolRule) return { decision: "ask", reason: toolRule[1] };
 if (typeof input.command !== "string") return null;

 const commands = commandsOf(input.command);
 const rule = COMMAND_RULES.find(([, pattern]) =>
  commands.some((command) => pattern.test(command)),
 );
 return rule ? { decision: rule[0], reason: rule[2] } : null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 const result = decide(JSON.parse(readFileSync(0, "utf8")));
 if (result) {
  process.stdout.write(
   JSON.stringify({
    hookSpecificOutput: {
     hookEventName: "PreToolUse",
     permissionDecision: result.decision,
     permissionDecisionReason: `${result.reason} (scripts/agent-guard.mjs)`,
    },
   }),
  );
 }
}
