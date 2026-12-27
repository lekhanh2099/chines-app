import { FileText } from "lucide-react";
import { expect, it } from "vitest";

import type { ContinueItem } from "@/features/skills-hub/components/ContinueStrip";

import { pickContinueItems } from "./home-continue";

const item = (id: string, at?: string): ContinueItem => ({
 id,
 at,
 href: "/notes",
 source: id,
 icon: FileText,
 tone: "neutral",
 title: id,
 where: "",
});

it("always offers the latest textbook, behind the skills used after it, and the note last", () => {
 const skillItems = [
  item("shadowing", "2026-12-26T10:00:00.000Z"),
  item("conversation", "2026-12-26T08:00:00.000Z"),
  item("dictation", "2026-12-25T08:00:00.000Z"),
  item("examHub", "2026-12-24T08:00:00.000Z"),
 ];
 const ids = (bookAt?: string) =>
  pickContinueItems({
   bookItems: [item("book", bookAt)],
   skillItems,
   noteItems: [item("note", "2026-12-27T08:00:00.000Z")],
  }).map(({ id }) => id);

 expect(ids("2026-12-26T09:00:00.000Z")).toEqual([
  "shadowing",
  "book",
  "conversation",
  "dictation",
  "note",
 ]);
 expect(ids()).toEqual(["shadowing", "conversation", "dictation", "book", "note"]);
});
