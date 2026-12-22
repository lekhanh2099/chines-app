import type { ComponentProps } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { loadAppMessages } from "@/i18n/messages";

import { SidePanelFrame, SidePanelMiniItem, SidePanelRow, SidePanelTrigger } from "./side-panel";

vi.mock("@/i18n/navigation", () => ({
 Link: ({ children, ...props }: ComponentProps<"a">) => <a {...props}>{children}</a>,
}));

const messages = await loadAppMessages("vi");

function renderPanel(isMini: boolean) {
 return renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   <SidePanelFrame
    label="Thư viện"
    count={2}
    isMini={isMini}
    onMiniChange={vi.fn()}
    toolbar={<span>Tìm kiếm</span>}
    footer={<span>Chân đầy đủ</span>}
    miniFooter={<span>Chân mini</span>}
    mini={
     <SidePanelMiniItem label="Gần đây" active>
      1
     </SidePanelMiniItem>
    }
   >
    <SidePanelRow leading={1} active aria-current="page">
     Gần đây
    </SidePanelRow>
   </SidePanelFrame>
  </NextIntlClientProvider>,
 );
}

describe("SidePanelFrame", () => {
 it("shows the title, tools, rows and footer at full size", () => {
  const markup = renderPanel(false);

  expect(markup).toContain('<aside aria-label="Thư viện"');
  expect(markup).toContain(">Thư viện</h2>");
  expect(markup).toContain("Tìm kiếm");
  expect(markup).toContain("Chân đầy đủ");
  expect(markup).not.toContain("Chân mini");
  expect(markup).toContain('aria-expanded="true"');
  expect(markup).toContain('aria-label="Thu gọn Thư viện"');
  expect(markup.match(/aria-current="page"/gu)).toHaveLength(1);
 });

 it("keeps every item named and a way back at mini size", () => {
  const markup = renderPanel(true);

  expect(markup).toContain('aria-expanded="false"');
  expect(markup).toContain('aria-label="Mở rộng Thư viện"');
  expect(markup).toContain('aria-label="Gần đây"');
  expect(markup).toContain("Chân mini");
  expect(markup).not.toContain("Tìm kiếm");
  expect(markup).not.toContain("Chân đầy đủ");
 });
});

describe("SidePanelTrigger", () => {
 it("names the list and the current choice, and announces a dialog", () => {
  const markup = renderToStaticMarkup(
   <SidePanelTrigger label="Thư viện" icon={null} meta={33}>
    Gần đây
   </SidePanelTrigger>,
  );

  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain("Thư viện: ");
  expect(markup).toContain("Gần đây");
  expect(markup).toContain("33");
 });
});
