import { describe, expect, it } from "vitest";

import type { ListeningPlaylist } from "./listening-playlist.schemas";
import {
 buildListeningLists,
 countTrackKinds,
 listeningListHref,
 listeningPlaylistList,
 markedTrackIds,
 totalDurationSec,
 totalWordCount,
 tracksOfKind,
} from "./listening-lists";
import type { ListeningBook, ListeningTrack } from "./listening-track.schemas";

const bridge: Omit<ListeningBook, "tracks" | "lessons"> = {
 id: "nhip-cau",
 kind: "book",
 title: "Nhịp cầu Hán ngữ",
 cover: { glyph: "桥", tone: "accent" },
};
const listening: typeof bridge = {
 id: "nghe-han-ngu-3",
 kind: "book",
 title: "Nghe Hán ngữ 3",
 cover: { glyph: "听", tone: "info" },
};
const words: typeof bridge = {
 id: "tu-vung-nhip-cau",
 kind: "vocab",
 title: "Từ vựng Nhịp cầu Hán ngữ",
 shortTitle: "Nhịp cầu Hán ngữ",
 cover: { glyph: "桥", tone: "success" },
};

function track(
 book: typeof bridge,
 name: string,
 kind: ListeningTrack["kind"],
 glyph: string,
): ListeningTrack {
 return {
  id: `${book.id}/${name}`,
  src: `/audio/${book.id}/${name}.mp3`,
  title: glyph,
  kind,
  bookId: book.id,
  bookTitle: book.title,
  lessonNumber: 1,
  durationSec: 60,
  cover: { ...book.cover, glyph },
  href: "/hsk",
 };
}

const books: readonly ListeningBook[] = [
 {
  ...bridge,
  tracks: [track(bridge, "l01-text", "text", "希"), track(bridge, "l05-reading", "reading", "投")],
  lessons: [
   { id: "nhip-cau-lesson-01", trackIds: ["nhip-cau/l01-text"] },
   { id: "nhip-cau-lesson-05", trackIds: ["nhip-cau/l05-reading"] },
  ],
 },
 {
  ...listening,
  tracks: [
   track(listening, "l01-main-text", "text", "迎"),
   track(listening, "l01-ext-1", "extra", "待"),
   track(listening, "l01-short-abcd", "exercise", "迎"),
  ],
  lessons: [
   {
    id: "nghe-han-ngu-3-lesson-1",
    trackIds: [
     "nghe-han-ngu-3/l01-main-text",
     "nghe-han-ngu-3/l01-ext-1",
     "nghe-han-ngu-3/l01-short-abcd",
    ],
   },
  ],
 },
 {
  ...words,
  tracks: [{ ...track(words, "l01-vocab", "vocab", "希"), wordCount: 70 }],
  lessons: [{ id: "nhip-cau-lesson-01", trackIds: ["tu-vung-nhip-cau/l01-vocab"] }],
 },
];

const playlist: ListeningPlaylist = {
 id: "p1",
 name: "Đi làm",
 trackIds: ["nghe-han-ngu-3/l01-short-abcd", "nhip-cau/l01-text", "tu-vung-nhip-cau/l01-vocab"],
 createdAt: 1,
 updatedAt: 1,
 deleted: false,
};

const lists = (includeExercises: boolean, markedLessonIds: readonly string[] = []) =>
 buildListeningLists({
  books,
  playlists: [playlist],
  includeExercises,
  markedIds: markedTrackIds(books, markedLessonIds),
  titles: { all: "Tất cả", marked: "Đã đánh dấu" },
 });
const idsOf = (tracks: readonly ListeningTrack[]) => tracks.map((item) => item.id);

describe("buildListeningLists", () => {
 it("lists all recordings, the books, the learner's playlists, and the words of the books", () => {
  expect(lists(false).map(({ id, kind, title }) => ({ id, kind, title }))).toEqual([
   { id: "all", kind: "all", title: "Tất cả" },
   { id: "marked", kind: "marked", title: "Đã đánh dấu" },
   { id: "nhip-cau", kind: "book", title: "Nhịp cầu Hán ngữ" },
   { id: "nghe-han-ngu-3", kind: "book", title: "Nghe Hán ngữ 3" },
   { id: "p1", kind: "playlist", title: "Đi làm" },
   { id: "tu-vung-nhip-cau", kind: "vocab", title: "Từ vựng Nhịp cầu Hán ngữ" },
  ]);
 });

 it("keeps the words out of all recordings, but not out of a playlist", () => {
  const listsWithWords = lists(true)
   .filter((list) => list.tracks.some((item) => item.kind === "vocab"))
   .map((list) => list.id);
  expect(listsWithWords).toEqual(["p1", "tu-vung-nhip-cau"]);
 });

 it("adds exercises to the books only when asked, and always keeps those of a playlist", () => {
  const exercise = "nghe-han-ngu-3/l01-short-abcd";
  const listsWith = (includeExercises: boolean) =>
   lists(includeExercises)
    .filter((list) => idsOf(list.tracks).includes(exercise))
    .map((list) => list.id);
  expect(listsWith(false)).toEqual(["p1"]);
  expect(listsWith(true)).toEqual(["all", "nghe-han-ngu-3", "p1"]);
  expect(lists(false)[0]?.tracks).toHaveLength(4);
  expect(lists(true)[0]?.tracks).toHaveLength(5);
 });
});

describe("the list of the marked lessons", () => {
 const marked = (...args: Parameters<typeof lists>) =>
  lists(...args).find((list) => list.id === "marked");

 it("has the recordings of the marked lessons and then their words, in the order of the books", () => {
  const list = marked(false, ["nghe-han-ngu-3-lesson-1", "nhip-cau-lesson-01"]);
  expect(idsOf(list?.tracks ?? [])).toEqual([
   "nhip-cau/l01-text",
   "nghe-han-ngu-3/l01-main-text",
   "nghe-han-ngu-3/l01-ext-1",
   "tu-vung-nhip-cau/l01-vocab",
  ]);
 });

 it("takes the exercises of a marked lesson along when asked", () => {
  const exercise = "nghe-han-ngu-3/l01-short-abcd";
  const list = marked(true, ["nghe-han-ngu-3-lesson-1"]);
  expect(idsOf(list?.tracks ?? [])).toContain(exercise);
 });

 it("is empty without marks or with lessons that have nothing to listen to", () => {
  expect(marked(true)).toMatchObject({ tracks: [], isPending: false });
  expect(marked(true, ["business-chinese-tm2-lesson-01"])?.tracks).toEqual([]);
 });

 it("says so while the marks are not known yet", () => {
  const pending = buildListeningLists({
   books,
   playlists: [],
   includeExercises: false,
   titles: { all: "Tất cả", marked: "Đã đánh dấu" },
  });
  expect(pending.filter((list) => list.isPending).map((list) => list.id)).toEqual(["marked"]);
 });
});

describe("listeningPlaylistList", () => {
 it("plays in the order of the playlist and leaves out what the app no longer has", () => {
  const trackIds = ["nghe-han-ngu-3/l01-ext-1", "nhip-cau/gone", "nhip-cau/l01-text"];
  expect(idsOf(listeningPlaylistList({ ...playlist, trackIds }, books).tracks)).toEqual([
   "nghe-han-ngu-3/l01-ext-1",
   "nhip-cau/l01-text",
  ]);
 });

 it("shows four covers from four tracks on, one below that and a sign of its own when empty", () => {
  const all = books.flatMap((book) => idsOf(book.tracks));
  const glyphs = (count: number) =>
   listeningPlaylistList({ ...playlist, trackIds: all.slice(0, count) }, books).covers.map(
    (cover) => cover.glyph,
   );
  expect(glyphs(5)).toEqual(["希", "投", "迎", "待"]);
  expect(glyphs(3)).toEqual(["希"]);
  expect(glyphs(0)).toEqual(["听"]);
 });
});

describe("tracks of a list", () => {
 const tracks = lists(true)[0]?.tracks ?? [];

 it("counts the kinds that occur, in one fixed order", () => {
  expect(countTrackKinds(tracks)).toEqual([
   { kind: "text", count: 2 },
   { kind: "reading", count: 1 },
   { kind: "extra", count: 1 },
   { kind: "exercise", count: 1 },
  ]);
  expect(countTrackKinds(tracksOfKind(tracks, "extra"))).toEqual([{ kind: "extra", count: 1 }]);
 });

 it("adds up the lengths and the words", () => {
  expect(totalDurationSec(tracks)).toBe(300);
  expect(totalDurationSec([])).toBe(0);
  expect(totalWordCount(books.flatMap((book) => book.tracks))).toBe(70);
 });
});

describe("listeningListHref", () => {
 it("names every list but the one that the page opens by itself", () => {
  expect(listeningListHref("all")).toBe("/skills/nghe-thu-dong");
  expect(listeningListHref("nhip-cau")).toBe("/skills/nghe-thu-dong?list=nhip-cau");
 });
});
