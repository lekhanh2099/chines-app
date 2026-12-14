import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { loadAppMessages } from "@/i18n/messages";
import type { AppLocale } from "@/i18n/config";
import { MandarinTtsProvider } from "@/features/speech/MandarinTtsProvider";
import { RadicalWorkspace } from "@/features/hanzihome/components/RadicalWorkspace";
import { RadicalDetailPanel } from "@/features/hanzihome/components/RadicalDetailPanel";
import type { StaticRadicalData } from "@/features/hanzihome/types";

vi.mock("@/i18n/navigation", () => ({
 Link: ({ children }: { children?: ReactNode }) => <a>{children}</a>,
 useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({ userId: null }),
}));
vi.mock("@/features/hanzihome/hooks/useHanziHomeCanEdit", () => ({
 useHanziHomeCanEdit: () => false,
}));
vi.mock("@/features/hanzihome/search/searchNavigationStore", () => ({
 useHanziHomeSearchNavigationIntent: () => null,
}));

const cases = [
 {
  locale: "vi",
  filter: "Lọc theo số nét",
  details: "Ý nghĩa cốt lõi",
 },
] satisfies ReadonlyArray<{
 locale: AppLocale;
 filter: string;
 details: string;
}>;

const radical: StaticRadicalData = {
 id: "water",
 index: 85,
 radical: "水",
 nameVi: "Thủy",
 strokes: 4,
 coreMeaning: { modern: "Nước là nội dung học" },
 variants: [],
 distinguish: [],
};

const noop = () => {};

describe("Radical locale ownership", () => {
 it.each(cases)("localizes chrome and keeps learner content in $locale", async (item) => {
  const messages = await loadAppMessages(item.locale);
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale={item.locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <MandarinTtsProvider>
     <QueryClientProvider client={new QueryClient()}>
      <RadicalWorkspace radicals={[radical]} />
     </QueryClientProvider>
     <RadicalDetailPanel radical={radical} editMode={false} onEdit={noop} />
    </MandarinTtsProvider>
   </NextIntlClientProvider>,
  );

  for (const value of [item.filter, item.details, "Thủy", "Nước là nội dung học"]) {
   expect(markup).toContain(value);
  }
  expect(markup).not.toContain("Radicals.");
 });
});
