import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";

import {
 assertOutsideRepository,
 exportStatement,
 readTableCopy,
 restoreStatement,
} from "./backup-database.mjs";

describe("database copy", () => {
 const folders = [];
 afterEach(async () => {
  await Promise.all(folders.splice(0).map((folder) => rm(folder, { recursive: true })));
 });

 it("refuses to write learner data into the public repository", () => {
  for (const inside of ["/repo", "/repo/data/copy", "/repo/..copy"]) {
   expect(() => assertOutsideRepository(inside, "/repo")).toThrow("outside this public repository");
  }
  expect(() => assertOutsideRepository("/repo-backup/2026-12-28", "/repo")).not.toThrow();
 });

 it("reads all tables in one statement, so the copy is one snapshot", () => {
  expect(exportStatement(["notes", 'odd"name'])).toBe(
   "select 'notes' as table_name, to_jsonb(t)::text as row_json from public.\"notes\" t" +
    " union all " +
    'select \'odd"name\' as table_name, to_jsonb(t)::text as row_json from public."odd""name" t',
  );
 });

 it("restores only missing rows, naming the copied columns and escaping text", () => {
  const sql = restoreStatement("notes", [JSON.stringify({ id: 1, title: "it's 笔记" })]);

  expect(sql).toContain('insert into public."notes" ("id", "title") overriding system value');
  expect(sql).toContain(`'[{"id":1,"title":"it''s 笔记"}]'::jsonb`);
  expect(sql).toMatch(/on conflict do nothing;$/);
  expect(restoreStatement("notes", [])).toBe("");
 });

 it("refuses a table file that is not the one the manifest describes", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "chines-app-copy-"));
  folders.push(folder);
  const content = '{"id":1}\n{"id":2}';
  const file = path.join(folder, "notes.ndjson.gz");
  await writeFile(file, gzipSync(content));
  const manifest = {
   tables: {
    notes: { rows: 2, sha256: createHash("sha256").update(content).digest("hex") },
   },
  };

  await expect(readTableCopy(folder, manifest, "notes")).resolves.toEqual(['{"id":1}', '{"id":2}']);

  const damaged = gunzipSync(await readFile(file))
   .toString()
   .replace("2", "3");
  await writeFile(file, gzipSync(damaged));
  await expect(readTableCopy(folder, manifest, "notes")).rejects.toThrow("does not match");
  await expect(readTableCopy(folder, manifest, "missing")).rejects.toThrow("no table missing");
 });
});
