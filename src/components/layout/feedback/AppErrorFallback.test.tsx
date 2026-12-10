import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AppErrorFallback } from "./AppErrorFallback";

describe("AppErrorFallback", () => {
 it("renders the branded alert card with title, description, digest, and recovery actions", () => {
  const markup = renderToStaticMarkup(
   <AppErrorFallback
    fullScreen
    title="Không thể tải trang này"
    description="Đã có sự cố xảy ra khi tải nội dung."
    retryLabel="Tải lại"
    backLabel="Quay lại"
    homeLabel="Về trang chủ"
    digestText="Mã lỗi: abc123"
    onRetry={vi.fn()}
   />,
  );

  expect(markup).toContain('role="alert"');
  expect(markup).toContain("Không thể tải trang này");
  expect(markup).toContain("Đã có sự cố xảy ra khi tải nội dung.");
  expect(markup).toContain("Mã lỗi: abc123");
  expect(markup).toContain("Tải lại");
  expect(markup).toContain("Quay lại");
  expect(markup).toContain("Về trang chủ");
  expect(markup).toContain("min-h-dvh");
 });
});
