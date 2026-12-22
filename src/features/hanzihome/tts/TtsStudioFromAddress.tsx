"use client";

import { useSearchParams } from "next/navigation";

import { TtsStudioWorkspace } from "./TtsStudioWorkspace";

/** Opens the studio with the text that another screen passed in the address. */
export function TtsStudioFromAddress() {
 return <TtsStudioWorkspace sourceText={useSearchParams().get("text") ?? ""} />;
}
