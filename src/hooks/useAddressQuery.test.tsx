import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { useAddressQuery } from "./useAddressQuery";

vi.mock("next/navigation", () => ({
 useSearchParams: () => {
  throw new Error("Reading the query takes the content out of the prerendered page");
 },
}));

function AddressQuery({ builtWith }: { builtWith?: string }) {
 return <p>{useAddressQuery(builtWith) || "none"}</p>;
}

it("puts the content for the query that a page is built with into the page", () => {
 expect(renderToString(<AddressQuery builtWith="tab=vocab" />)).toBe("<p>tab=vocab</p>");
 expect(renderToString(<AddressQuery />)).toBe("<p>none</p>");
});
