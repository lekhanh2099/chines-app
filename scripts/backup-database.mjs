// Copies every table of the Supabase project to gzipped NDJSON files, and turns a copy back into SQL.
// The Free plan has no automatic backups, so learner data (notes, answers, progress) needs this.
//
// Take a copy (read-only on the database; one statement, so all tables share one snapshot):
//   SUPABASE_PROJECT_REF=… SUPABASE_ACCESS_TOKEN=… npm run backup:export -- <new folder>
// Print the SQL that puts missing rows back, for all tables or only the named ones:
//   npm run backup:restore-sql -- <folder> [table …] > restore.sql
//
// This repository is public, so the export refuses a folder inside it. Not included: AI keys,
// sign-in accounts (auth schema) and Storage files.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const MANIFEST = "manifest.json";
/** Encrypted third-party credentials: their owner enters them again after a restore. */
const EXCLUDED_TABLES = new Set(["user_api_keys"]);

const quoteIdentifier = (name) => `"${name.replaceAll('"', '""')}"`;
const quoteLiteral = (text) => `'${text.replaceAll("'", "''")}'`;
const sha256 = (text) => createHash("sha256").update(text).digest("hex");

/** Throws when `folder` is the public repository or lies inside it. */
export function assertOutsideRepository(folder, repoRoot = REPO_ROOT) {
 const relative = path.relative(repoRoot, path.resolve(folder));
 const [firstStep] = relative.split(path.sep);
 if (firstStep !== ".." && !path.isAbsolute(relative)) {
  throw new Error("Choose a folder outside this public repository: the copy holds learner data.");
 }
}

/** One statement for all tables: a single statement always reads one consistent snapshot. */
export function exportStatement(tables) {
 return tables
  .map(
   (table) =>
    `select ${quoteLiteral(table)} as table_name, to_jsonb(t)::text as row_json from public.${quoteIdentifier(table)} t`,
  )
  .join(" union all ");
}

/** Names the copied columns, so columns added since the copy keep their defaults. */
export function restoreStatement(table, lines) {
 if (lines.length === 0) return "";
 const columns = Object.keys(JSON.parse(lines[0])).map(quoteIdentifier).join(", ");
 const target = `public.${quoteIdentifier(table)}`;
 return [
  `insert into ${target} (${columns}) overriding system value`,
  `select ${columns} from jsonb_populate_recordset(null::${target}, ${quoteLiteral(`[${lines.join(",")}]`)}::jsonb)`,
  "on conflict do nothing;",
 ].join("\n");
}

async function readOnlyQuery(query) {
 const projectRef = process.env.SUPABASE_PROJECT_REF;
 const accessToken = process.env.SUPABASE_ACCESS_TOKEN;
 if (!projectRef || !accessToken) {
  throw new Error("Set SUPABASE_PROJECT_REF and SUPABASE_ACCESS_TOKEN.");
 }
 const response = await fetch(
  `https://api.supabase.com/v1/projects/${projectRef}/database/query/read-only`,
  {
   method: "POST",
   headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
   body: JSON.stringify({ query }),
  },
 );
 if (!response.ok) {
  throw new Error(`Supabase refused the query (${response.status}): ${await response.text()}`);
 }
 return response.json();
}

async function exportDatabase(folder) {
 assertOutsideRepository(folder);
 const found = await readOnlyQuery(
  `select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition order by 1`,
 );
 const tables = found.map((row) => row.name).filter((name) => !EXCLUDED_TABLES.has(name));
 if (tables.length === 0) throw new Error("The project has no public tables to copy.");

 const [state] = await readOnlyQuery(
  "select now() as taken_at, (select max(version) from supabase_migrations.schema_migrations) as migration",
 );
 const linesByTable = new Map(tables.map((table) => [table, []]));
 for (const row of await readOnlyQuery(exportStatement(tables))) {
  linesByTable.get(row.table_name).push(row.row_json);
 }

 await mkdir(folder, { recursive: true });
 const manifest = {
  takenAt: state.taken_at,
  projectRef: process.env.SUPABASE_PROJECT_REF,
  migration: state.migration,
  excludedTables: [...EXCLUDED_TABLES],
  tables: {},
 };
 for (const [table, lines] of linesByTable) {
  const content = lines.join("\n");
  manifest.tables[table] = { rows: lines.length, sha256: sha256(content) };
  // "wx" never overwrites an earlier copy.
  await writeFile(path.join(folder, `${table}.ndjson.gz`), gzipSync(content), { flag: "wx" });
 }
 // Written last: a folder without a manifest is an unfinished copy and cannot be restored.
 await writeFile(path.join(folder, MANIFEST), `${JSON.stringify(manifest, null, 1)}\n`, {
  flag: "wx",
 });
 const rows = [...linesByTable.values()].reduce((sum, lines) => sum + lines.length, 0);
 console.log(`Copied ${rows} rows of ${tables.length} tables to ${folder}`);
}

/** Reads one table of a copy and proves that the file is the one the manifest describes. */
export async function readTableCopy(folder, manifest, table) {
 const expected = manifest.tables[table];
 if (!expected) throw new Error(`The copy has no table ${table}.`);
 const content = gunzipSync(await readFile(path.join(folder, `${table}.ndjson.gz`))).toString();
 const lines = content === "" ? [] : content.split("\n");
 if (sha256(content) !== expected.sha256 || lines.length !== expected.rows) {
  throw new Error(`The copy of ${table} does not match its manifest.`);
 }
 return lines;
}

async function printRestoreSql(folder, requestedTables) {
 const manifest = JSON.parse(await readFile(path.join(folder, MANIFEST), "utf8"));
 const tables = requestedTables.length > 0 ? requestedTables : Object.keys(manifest.tables);
 const statements = [];
 for (const table of tables) {
  statements.push(restoreStatement(table, await readTableCopy(folder, manifest, table)));
 }
 process.stdout.write(
  [
   `-- Copy of ${manifest.projectRef} taken at ${manifest.takenAt}, migration ${manifest.migration}`,
   "begin;",
   // Rows arrive table by table: foreign keys and triggers must not run in between.
   "set local session_replication_role = replica;",
   ...statements.filter(Boolean),
   "commit;",
   "",
  ].join("\n"),
 );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 const [command, folder, ...tables] = process.argv.slice(2);
 if (command === "export" && folder && tables.length === 0) await exportDatabase(folder);
 else if (command === "restore-sql" && folder) await printRestoreSql(folder, tables);
 else
  throw new Error("Usage: backup-database.mjs export <folder> | restore-sql <folder> [table …]");
}
