import { renderToReadableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { RouteLoadingBoundary } from "./RouteLoadingBoundary";

vi.mock("next/navigation", () => ({ useSelectedLayoutSegment: () => "hsk" }));

it("keeps a long page in the visible HTML instead of behind the loading text", async () => {
 const lesson = Array.from({ length: 5_000 }, (_, index) => `passage-${index}`).join(" ");
 const page = await renderToReadableStream(
  <html lang="vi">
   <body>
    <RouteLoadingBoundary>
     <article>{lesson}</article>
    </RouteLoadingBoundary>
   </body>
  </html>,
 );
 const html = await new Response(page).text();

 expect(html).toContain(`<article>${lesson}</article>`);
 expect(html).not.toContain("<div hidden");
});
