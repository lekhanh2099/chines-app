import { NextRequest, NextResponse } from "next/server";
import { expect, it, vi } from "vitest";

import { proxy } from "./proxy";

vi.mock("@/lib/supabase/middleware", () => ({
 updateSession: async (_request: NextRequest, response: NextResponse) => response,
}));
vi.mock("next-intl/middleware", () => ({
 default: () => () => new NextResponse("page"),
}));

it.each([
 ["/vi/hsk/han-thuong-mai?lesson=4&tab=vocab", "/vi/hsk/han-thuong-mai/4?tab=vocab"],
 ["/hsk/doc-hieu?lesson=2", "/vi/hsk/doc-hieu/2"],
])("sends the old lesson link %s to the lesson page", async (href, target) => {
 const response = await proxy(new NextRequest(new URL(href, "https://study.example")));

 expect(response.status).toBe(307);
 expect(response.headers.get("location")).toBe(`https://study.example${target}`);
});

it("opens a lesson page without a redirect", async () => {
 const request = new NextRequest("https://study.example/vi/hsk/han-thuong-mai/4?tab=vocab");
 const response = await proxy(request);

 expect(response.status).toBe(200);
});
