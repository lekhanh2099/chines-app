import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/types/supabase.generated";
import type { DbNote } from "@/types/database";
import {
 NoteConflictError,
 getNoteById,
 updateNoteContent,
 updateReadingContent,
 updateNoteTitle,
 updateNoteLibraryMetadata,
 getUserNotes,
 getNotesByCategory,
 getNoteFolders,
 type NoteListItem,
} from "./notes.service";

const fetchRequest = vi.fn<typeof fetch>();
const client = createClient<Database>("https://notes-test.supabase.co", "test-key", {
 global: { fetch: fetchRequest },
 auth: { persistSession: false, autoRefreshToken: false },
 db: { retry: false },
});

function requestUrl(input: Parameters<typeof fetch>[0]) {
 return new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
}
function listNote(index: number): Omit<NoteListItem, "links"> {
 return {
  id: `note-${String(index).padStart(4, "0")}`,
  title: `Note ${index}`,
  tags: [],
  status: "draft",
  category: "general",
  short_id: null,
  updated_at: "2026-10-04T00:00:00Z",
  linked_lesson_id: null,
  folder_id: null,
  reading_status: null,
  source_url: null,
  source_host: null,
  source_label: null,
  source_author: null,
  source_published_at: null,
  source_captured_at: null,
  revision: 0,
 };
}
/** The row the database answers with: the note and the lesson links embedded in it. */
function linkedNoteRow(index: number) {
 return {
  ...listNote(index),
  lesson_note_links: [
   {
    note_id: `note-${String(index).padStart(4, "0")}`,
    target_type: "hanzihome_lesson",
    target_key: `lesson-${index}`,
    relation_type: "main",
    updated_at: "2026-10-05T00:00:00Z",
   },
  ],
 };
}
describe("Notes complete collection reads", () => {
 it("loads 1001 notes with their own lesson links in one request per page", async () => {
  const notes = Array.from({ length: 1001 }, (_, index) => linkedNoteRow(index));
  fetchRequest.mockImplementation(async (input) => {
   const url = requestUrl(input);
   expect(url.pathname).toBe("/rest/v1/notes");
   const from = Number(url.searchParams.get("offset") ?? 0);
   const limit = Number(url.searchParams.get("limit"));
   expect(limit).toBe(1000);
   expect(url.searchParams.get("order")).toBe("updated_at.desc,id.asc");
   expect(url.searchParams.get("user_id")).toBe("eq.user-1");
   expect(url.searchParams.get("lesson_note_links.user_id")).toBe("eq.user-1");
   expect(url.searchParams.get("lesson_note_links.order")).toBe("id.asc");
   return Response.json(notes.slice(from, from + limit));
  });
  const result = await getUserNotes(client, "user-1");
  expect(result).toHaveLength(1001);
  expect(result.at(-1)).toEqual({
   ...listNote(1000),
   links: [
    {
     noteId: "note-1000",
     targetType: "hanzihome_lesson",
     targetKey: "lesson-1000",
     relationType: "main",
     updatedAt: "2026-10-05T00:00:00Z",
    },
   ],
  });
  expect(fetchRequest).toHaveBeenCalledTimes(2);
 });
 it("preserves the category filter on every page", async () => {
  fetchRequest.mockImplementation(async (input) => {
   const url = requestUrl(input);
   expect(url.searchParams.get("category")).toBe("eq.general");
   const from = Number(url.searchParams.get("offset") ?? 0);
   return Response.json(
    from === 0
     ? Array.from({ length: 1000 }, (_, index) => linkedNoteRow(index))
     : [linkedNoteRow(1000)],
   );
  });
  await expect(getNotesByCategory(client, "user-1", "general")).resolves.toHaveLength(1001);
 });
 it("rejects a failed later page and rows without links instead of returning partial data", async () => {
  fetchRequest.mockImplementation(async (input) => {
   const url = requestUrl(input);
   if (url.searchParams.get("offset") === "0")
    return Response.json(Array.from({ length: 1000 }, (_, index) => linkedNoteRow(index)));
   return Response.json(
    { code: "42501", message: "Denied", details: "", hint: "" },
    { status: 403 },
   );
  });
  await expect(getUserNotes(client, "user-1")).rejects.toMatchObject({ code: "42501" });
  fetchRequest.mockImplementation(async () => Response.json([listNote(0)]));
  await expect(getUserNotes(client, "user-1")).rejects.toThrow("lesson_note_links");
 });
 it("loads all folders beyond the configured cap with deterministic ties", async () => {
  fetchRequest.mockImplementation(async (input) => {
   const url = requestUrl(input);
   expect(url.searchParams.get("order")).toBe("position.asc,name.asc,id.asc");
   const from = Number(url.searchParams.get("offset") ?? 0);
   return Response.json(
    Array.from({ length: from === 0 ? 1000 : 1 }, (_, index) => ({
     id: `folder-${from + index}`,
     user_id: "user-1",
     parent_id: null,
     name: "Folder",
     color: "purple",
     position: 0,
     created_at: "2026-10-04T00:00:00Z",
     updated_at: "2026-10-04T00:00:00Z",
    })),
   );
  });
  await expect(getNoteFolders(client, "user-1")).resolves.toHaveLength(1001);
  expect(fetchRequest).toHaveBeenCalledTimes(2);
 });
});
beforeEach(() => {
 fetchRequest.mockReset();
});

function savedNote(overrides?: Partial<DbNote>): DbNote {
 return {
  ...listNote(1),
  id: "note-1",
  user_id: "user-1",
  revision: 1,
  content: { text: "saved" },
  reading_content: null,
  split_view_enabled: false,
  is_published: false,
  created_at: "2026-10-08T00:00:00Z",
  ...overrides,
 };
}

describe("Notes service acknowledgements", () => {
 it("rejects a failed detail read instead of returning not-found", async () => {
  fetchRequest.mockResolvedValue(
   Response.json({ code: "42501", message: "Denied", details: "", hint: "" }, { status: 403 }),
  );
  await expect(getNoteById(client, "note-1", "user-1")).rejects.toMatchObject({ code: "42501" });
 });
 it("keeps a valid missing detail empty", async () => {
  fetchRequest.mockResolvedValue(Response.json([]));
  await expect(getNoteById(client, "note-1", "user-1")).resolves.toBeNull();
 });
 it("does not acknowledge content, reading or title when no row was updated", async () => {
  fetchRequest.mockImplementation(async () => Response.json([]));
  await expect(
   updateNoteContent(client, "note-1", { text: "unsaved" }, 0, "user-1"),
  ).rejects.toThrow();
  await expect(updateReadingContent(client, "note-1", null, 0, "user-1")).rejects.toThrow();
  await expect(updateNoteTitle(client, "note-1", "New title", 0, "user-1")).rejects.toThrow();
 });
 it("acknowledges an actual updated row", async () => {
  const row = savedNote();
  fetchRequest.mockResolvedValue(Response.json(row));
  await expect(
   updateNoteContent(client, "note-1", { text: "saved" }, 0, "user-1"),
  ).resolves.toEqual(row);
  const request = fetchRequest.mock.calls[0];
  if (!request) throw new Error("Missing RPC request");
  expect(requestUrl(request[0]).pathname).toBe("/rest/v1/rpc/update_note_with_revision");
  expect(request[1]?.method).toBe("POST");
  expect(request[1]?.body).toBe(
   JSON.stringify({
    p_note_id: "note-1",
    p_expected_owner: "user-1",
    p_expected_revision: 0,
    p_changes: { content: { text: "saved" } },
   }),
  );
 });
 it("rejects a zero-row metadata import", async () => {
  fetchRequest.mockResolvedValue(Response.json([]));
  await expect(
   updateNoteLibraryMetadata(client, "note-1", { readingStatus: "reading" }, 0, "user-1"),
  ).rejects.toThrow();
 });
 it.each([{ user_id: "other-user" }, { id: "other-note" }, { revision: 0 }])(
  "rejects an acknowledgement for a different owner, note or revision: %j",
  async (changes) => {
   fetchRequest.mockResolvedValue(Response.json(savedNote(changes)));
   await expect(
    updateNoteContent(client, "note-1", { text: "saved" }, 0, "user-1"),
   ).rejects.toThrow("did not acknowledge");
  },
 );
 it("preserves the fresh server snapshot on a stale revision and does not retry a write", async () => {
  const row = savedNote({ revision: 4, content: { text: "another device" } });
  fetchRequest.mockImplementation(async (input) => {
   const url = requestUrl(input);
   if (url.pathname.endsWith("/update_note_with_revision"))
    return Response.json(
     { code: "40001", message: "NOTE_REVISION_CONFLICT", details: "", hint: "" },
     { status: 409 },
    );
   expect(url.pathname).toBe("/rest/v1/notes");
   expect(url.searchParams.get("user_id")).toBe("eq.user-1");
   return Response.json({ ...row, lesson_note_links: [] });
  });
  const failure = updateNoteTitle(client, "note-1", "local title", 0, "user-1");
  await expect(failure).rejects.toBeInstanceOf(NoteConflictError);
  await expect(failure).rejects.toMatchObject({ serverNote: { ...row, links: [] } });
  expect(
   fetchRequest.mock.calls.filter(([input]) =>
    requestUrl(input).pathname.endsWith("/update_note_with_revision"),
   ),
  ).toHaveLength(1);
 });
});
