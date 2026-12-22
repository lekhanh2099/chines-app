import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

async function loadForDeployment(version: string) {
 vi.resetModules();
 vi.stubEnv("NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA", version);
 const { versionedContentUrl } = await import("@/lib/content-version");
 const { shippedContentJson } = await import("./shipped-content");
 const cacheHeader = (url: string) =>
  shippedContentJson(new Request(new URL(url, "https://app.example")), { lesson: 1 }).headers.get(
   "Cache-Control",
  );
 return { versionedContentUrl, cacheHeader };
}

describe("content that ships with a deployment", () => {
 afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
 });

 it("may be kept for good under the address of the deployment that serves it", async () => {
  const { versionedContentUrl, cacheHeader } = await loadForDeployment("build-2");

  expect(versionedContentUrl("/api/lessons/1")).toBe("/api/lessons/1?v=build-2");
  expect(versionedContentUrl("/api/catalog?courseId=a")).toBe("/api/catalog?courseId=a&v=build-2");
  expect(cacheHeader(versionedContentUrl("/api/lessons/1"))).toBe(
   "public, max-age=31536000, immutable",
  );
 });

 it("is never kept for a page from another deployment or without a version", async () => {
  const { cacheHeader } = await loadForDeployment("build-2");

  expect(cacheHeader("/api/lessons/1?v=build-1")).toBe("private, no-store");
  expect(cacheHeader("/api/lessons/1")).toBe("private, no-store");
 });

 it("is never kept outside a deployment", async () => {
  const { versionedContentUrl, cacheHeader } = await loadForDeployment("");

  expect(versionedContentUrl("/api/lessons/1")).toBe("/api/lessons/1");
  expect(cacheHeader("/api/lessons/1?v=")).toBe("private, no-store");
 });
});
