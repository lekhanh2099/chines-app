import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/content-version", () => ({ contentVersion: "build-1" }));

import { GET } from "./route";

const get = (kind: string, query = "") =>
 GET(new Request(`https://app.example/api${query}`), { params: Promise.resolve({ kind }) });
const isStudioItem = (item: { id: string }) => item.id.startsWith("hanzihome-studio-");

describe("GET /api/hanzihome/aggregate/:kind", () => {
 it("serves the grammar of one Studio course and of all of them", async () => {
  const course = await get("grammar", "?courseId=hanzihome-studio-grammar&bookId=&lessonId=&q=");
  const all = await get("grammar");

  expect(course.status).toBe(200);
  expect((await course.json()).items).toHaveLength(577);
  expect((await all.json()).items).toHaveLength(581);
 });

 it("lists the words of the course books before the Studio words", async () => {
  const response = await get("vocab");

  expect(response.status).toBe(200);
  const { items } = await response.json();
  expect(items[0]).toMatchObject({ word: "喂", bookId: "hanyu-q2-shang", lessonNumber: 1 });
  expect(items.findIndex(isStudioItem)).toBe(items.length - 354);
  expect(items.filter(isStudioItem)).toHaveLength(354);
 });

 it("applies the filters to the words", async () => {
  const { items } = await (await get("vocab", "?bookId=hanyu-q3-shang&q=尽管")).json();

  expect(items).toEqual([expect.objectContaining({ word: "尽管", bookId: "hanyu-q3-shang" })]);
 });

 it("lets the browser keep the answer of this deployment only", async () => {
  const shipped = await get("vocab", "?lessonId=none&v=build-1");
  const other = await get("vocab", "?lessonId=none&v=build-2");

  expect(shipped.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
  expect(other.headers.get("Cache-Control")).toBe("private, no-store");
 });

 it("rejects an unknown kind", async () => {
  expect((await get("lessons")).status).toBe(400);
 });
});
