import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppLoading } from "./app-loading";

describe("AppLoading", () => {
 it("renders the Tianzigé brush mark and accessible status attributes by default", () => {
  const markup = renderToStaticMarkup(<AppLoading />);

  expect(markup).toContain('data-slot="app-loading"');
  expect(markup).toContain('role="status"');
  expect(markup).toContain('aria-busy="true"');
  expect(markup).toContain('aria-label="Đang tải…"');
  expect(markup).toContain("app-loading-s1");
  expect(markup).toContain("app-loading-seal");
 });

 it("renders visible label and matching aria-label when label is supplied", () => {
  const markup = renderToStaticMarkup(
   <AppLoading variant="section" surface="card" label="Đang tải ghi chú gần đây" />,
  );

  expect(markup).toContain('aria-label="Đang tải ghi chú gần đây"');
  expect(markup).toContain("Đang tải ghi chú gần đây");
  expect(markup).toContain("bg-bg-card");
 });

 it("renders the subtle hairline progress bar only in page variant", () => {
  const pageMarkup = renderToStaticMarkup(<AppLoading variant="page" label="Đang tải trang…" />);
  const inlineMarkup = renderToStaticMarkup(<AppLoading variant="inline" label="Đang đồng bộ…" />);

  expect(pageMarkup).toContain("app-loading-bar");
  expect(inlineMarkup).not.toContain("app-loading-bar");
 });
});
