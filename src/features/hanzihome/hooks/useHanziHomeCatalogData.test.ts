import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const useQuery = vi.hoisted(() => vi.fn(() => ({ data: undefined })));
vi.mock("@tanstack/react-query", async (importOriginal) => {
 const original = await importOriginal<typeof import("@tanstack/react-query")>();
 return { ...original, useQuery };
});

import { useHanziHomeCatalogQuery } from "./useHanziHomeCatalogData";

it("asks for the catalog without a network, so that the page can leave its loading state", () => {
 function CatalogPage() {
  useHanziHomeCatalogQuery();
  return null;
 }
 renderToStaticMarkup(createElement(CatalogPage));

 expect(useQuery).toHaveBeenLastCalledWith(
  expect.objectContaining({ networkMode: "always", retry: false }),
 );
});
