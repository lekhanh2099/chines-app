import "server-only";

import { NextResponse } from "next/server";

import { privateNoStoreJson } from "@/lib/api/authenticated-route";
import { contentVersion } from "@/lib/content-version";
import type { JsonFieldValue } from "@/types/json";

/**
 * Answers with content that only changes with a deployment. The browser may keep the answer when
 * the request names this deployment; a page from another one gets an answer it must not keep.
 */
export function shippedContentJson(request: Request, body: JsonFieldValue) {
 const requestedVersion = new URL(request.url).searchParams.get("v");
 if (!contentVersion || requestedVersion !== contentVersion) return privateNoStoreJson(body);
 return NextResponse.json(body, {
  headers: { "Cache-Control": "public, max-age=31536000, immutable" },
 });
}
