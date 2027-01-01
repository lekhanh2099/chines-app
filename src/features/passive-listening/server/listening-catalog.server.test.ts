import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";
import {
 getCourseTextbookCatalog,
 getStudyTextbookCatalog,
 getTextbookCatalog,
 getTextbookCatalogForBookKeys,
} from "@/features/hanzihome/static-json/textbook-catalog";

import { listeningPlaylistList, playlistTrackIds } from "../model/listening-lists";
import { listeningTrackSchema } from "../model/listening-track.schemas";
import { linesForTrack, textLines } from "../model/track-lines";
import { getListeningBooks } from "./listening-catalog.server";

const allBooks = getListeningBooks((book) => `Từ vựng ${book}`);
const books = allBooks.filter((book) => book.kind === "book");
const tracks = books.flatMap((book) => book.tracks);
const vocabBooks = allBooks.filter((book) => book.kind === "vocab");
const vocabTracks = vocabBooks.flatMap((book) => book.tracks);

/** Playlists on every device hold these ids. Whole recording ids still select all their parts. */
const listed = {
 "nhip-cau": [
  "nhip-cau/l01-text | 希 我的“希望工程” | text 1 | 337",
  "nhip-cau/l02-text | 差 差不多先生传 | text 2 | 300",
  "nhip-cau/l03-text | 记 我记忆中的两个女孩 | text 3 | 338",
  "nhip-cau/l04-text | 醉 醉人的春夜 | text 4 | 326",
  "nhip-cau/l05-text | 话 话说“面的” | text 5 | 334",
  "nhip-cau/l05-reading#nhip-cau-lesson-05-source-562 | 投 投诉拒载 | reading 5 | 117",
  "nhip-cau/l05-reading#nhip-cau-lesson-05-source-578 | 怎 怎么叫丈夫起床 | reading 5 | 144",
  "nhip-cau/l05-reading#nhip-cau-lesson-05-source-620 | 封 一封电报 | reading 5 | 86",
  "nhip-cau/l06-text | 眼 眼光 | text 6 | 455",
  "nhip-cau/l06-reading#nhip-cau-lesson-06-source-537 | 胡 胡适的白话电报 | reading 6 | 158",
  "nhip-cau/l06-reading#nhip-cau-lesson-06-source-573 | 吃 “吃”文化 | reading 6 | 151",
  "nhip-cau/l06-reading#nhip-cau-lesson-06-source-621 | 画 画家和他的孙女 | reading 6 | 100",
  "nhip-cau/l07-text | 吸 吸烟者的烦恼 | text 7 | 338",
  "nhip-cau/l07-reading#nhip-cau-lesson-07-source-476 | 烟 烟酒不分家 | reading 7 | 74",
  "nhip-cau/l07-reading#nhip-cau-lesson-07-source-484 | 烟 烟酒对话 | reading 7 | 130",
  "nhip-cau/l07-reading#nhip-cau-lesson-07-source-522 | 不 不许偷看 | reading 7 | 61",
  "nhip-cau/l08-text | 广 广告与顾客 | text 8 | 434",
  "nhip-cau/l09-text | 李 李群求职记 | text 9 | 445",
  "nhip-cau/l09-reading#nhip-cau-lesson-09-source-614 | 招 招聘考试 | reading 9 | 182",
  "nhip-cau/l09-reading#nhip-cau-lesson-09-source-678 | 机 机会意味着什么 | reading 9 | 145",
  "nhip-cau/l09-reading#nhip-cau-lesson-09-source-702 | 再 再见，礼品店 | reading 9 | 97",
  "nhip-cau/l10-text | 写 写在助残日之前 | text 10 | 410",
  "nhip-cau/l11-text | 热 热爱绿色 | text 11 | 326",
  "nhip-cau/l11-reading#nhip-cau-lesson-11-section-5-pdf-1 | 保 保护黄河 | reading 11 | 174",
  "nhip-cau/l11-reading#nhip-cau-lesson-11-section-5-pdf-7 | 对 我对青霉素过敏 | reading 11 | 134",
  "nhip-cau/l11-reading#nhip-cau-lesson-11-section-5-pdf-35 | 小 小心钥匙 | reading 11 | 97",
  "nhip-cau/l12-text | 买 买彩票 | text 12 | 411",
  "nhip-cau/l12-reading#nhip-cau-lesson-12-section-5-pdf-1 | 八 八万元奖金应该属于谁 | reading 12 | 195",
  "nhip-cau/l12-reading#nhip-cau-lesson-12-section-5-pdf-10 | 买 买彩票与心理卫生 | reading 12 | 207",
  "nhip-cau/l12-reading#nhip-cau-lesson-12-section-5-pdf-29 | 周 周末之夜 | reading 12 | 151",
 ],
 tm3: [
  "han-thuong-mai-3/l01-text | 开 开户汇款 | text 1 | 110",
  "han-thuong-mai-3/l01-reading | 信 信用卡理财选择多 | reading 1 | 106",
  "han-thuong-mai-3/l02-text | 按 按揭买房 | text 2 | 154",
  "han-thuong-mai-3/l02-reading | 贷 贷款买车好处多 | reading 2 | 112",
  "han-thuong-mai-3/l03-text | 租 租金可以再便宜一点儿吗？ | text 3 | 200",
  "han-thuong-mai-3/l03-reading | 终 终于有了自己的房子 | reading 3 | 120",
  "han-thuong-mai-3/l04-text | 召 召开业主大会 | text 4 | 140",
  "han-thuong-mai-3/l04-reading | 拾 拾金不昧的管理员 | reading 4 | 99",
  "han-thuong-mai-3/l05-text | 搞 搞一些促销活动吧 | text 5 | 119",
  "han-thuong-mai-3/l06-text | 参 参加服装交易会 | text 6 | 113",
  "han-thuong-mai-3/l07-text | 广 广告策划得怎么样了？ | text 7 | 110",
  "han-thuong-mai-3/l07-reading | 广 广告有真有假 | reading 7 | 124",
  "han-thuong-mai-3/l08-text | 无 无限商机尽在互联网 | text 8 | 104",
  "han-thuong-mai-3/l08-reading | 节 节日新商机 | reading 8 | 115",
  "han-thuong-mai-3/l09-text | 顾 “顾问式”销售理念 | text 9 | 162",
  "han-thuong-mai-3/l10-text | 海 海尔服务美名传 | text 10 | 169",
  "han-thuong-mai-3/l10-reading | 海 海尔员工不肯迟到一秒 | reading 10 | 125",
 ],
 "nghe-han-ngu-3": [
  "nghe-han-ngu-3/l01-main-text | 迎 迎来送往 | text 1 | 153",
  "nghe-han-ngu-3/l01-ext-1 | 待 待客 | extra 1 | 107",
  "nghe-han-ngu-3/l01-ext-2 | 握 握手 | extra 1 | 88",
  "nghe-han-ngu-3/l01-short-abcd | 迎 迎来送往 | exercise 1 | 283",
  "nghe-han-ngu-3/l02-main-text | 左 左邻右舍 | text 2 | 143",
  "nghe-han-ngu-3/l02-ext-1 | 几 我的几家邻居 | extra 2 | 119",
  "nghe-han-ngu-3/l02-ext-2 | 家 他们的家 | extra 2 | 189",
  "nghe-han-ngu-3/l02-short-abcd | 左 左邻右舍 | exercise 2 | 319",
  "nghe-han-ngu-3/l03-main-text | 中 跟中国不一样 | text 3 | 169",
  "nghe-han-ngu-3/l03-ext-1 | 安 安排座位的学问 | extra 3 | 85",
  "nghe-han-ngu-3/l03-ext-2 | 手 手的语言 | extra 3 | 142",
  "nghe-han-ngu-3/l03-short-abcd | 中 跟中国不一样 | exercise 3 | 296",
  "nghe-han-ngu-3/l04-main-text | 送 送什么礼物好 | text 4 | 106",
  "nghe-han-ngu-3/l04-ext-1 | 大 大学校园里的社交 | extra 4 | 134",
  "nghe-han-ngu-3/l04-ext-2 | 怎 怎样送礼物 | extra 4 | 91",
  "nghe-han-ngu-3/l04-short-abcd | 送 送什么礼物好 | exercise 4 | 322",
  "nghe-han-ngu-3/l05-main-text | 谢 谢谢你的“生日” | text 5 | 183",
  "nghe-han-ngu-3/l05-ext-1 | 红 一个红苹果 | extra 5 | 150",
  "nghe-han-ngu-3/l05-ext-2 | 举 举手 | extra 5 | 86",
  "nghe-han-ngu-3/l05-short-abcd | 谢 谢谢你的“生日” | exercise 5 | 316",
  "nghe-han-ngu-3/l06-main-text | 谈 谈婚论嫁 | text 6 | 191",
  "nghe-han-ngu-3/l06-ext-1 | 心 我心中的他（她） | extra 6 | 130",
  "nghe-han-ngu-3/l06-ext-2 | 征 征婚 | extra 6 | 184",
  "nghe-han-ngu-3/l06-short-abcd | 谈 谈婚论嫁 | exercise 6 | 315",
 ],
};

describe("getListeningBooks", () => {
 it("lists the three parts of lesson 7 in an old playlist and keeps the original MP3", () => {
  const trackIds = ["nhip-cau/l07-text", "nhip-cau/l07-reading", "nhip-cau/l08-text"];
  const playlist = listeningPlaylistList({ id: "p", name: "Playlist", trackIds }, books);
  expect(playlist.tracks.map(({ title }) => title)).toEqual([
   "吸烟者的烦恼",
   "烟酒不分家",
   "烟酒对话",
   "不许偷看",
   "广告与顾客",
  ]);
  const readings = playlist.tracks.slice(1, 4);
  expect(readings.map(({ src }) => src)).toEqual(Array(3).fill("/audio/nhip-cau/l07-reading.mp3"));
  expect(readings.map(({ startSec }) => startSec)).toEqual([0.35, 76.12, 207.73]);
  const ids = readings.map(({ id }) => id);
  expect(playlistTrackIds(["missing", trackIds[1], ids[1]], books)).toEqual(["missing", ...ids]);
  expect(playlistTrackIds([ids[2], ids[0]], books)).toEqual([ids[2], ids[0]]);
  expect(trackIds).toHaveLength(3);
 });

 it.each([5, 6, 7, 9, 11, 12])("keeps every recorded line exactly once in lesson %i", (number) => {
  const lesson = getTextbookLesson("nhip-cau", number);
  if (!lesson) throw new Error("Missing lesson");
  const parts = tracks.filter(
   (track) =>
    track.bookId === lesson.bookKey && track.lessonNumber === number && track.kind === "reading",
  );
  expect(parts).toHaveLength(3);
  const lines = textLines(lesson, parts[0].src);
  const heard = parts.flatMap((part) => {
   const selected = linesForTrack(lines, part);
   expect(selected[0].startSec).toBe(0);
   expect(selected.at(-1)?.endSec).toBeCloseTo(part.durationSec);
   return selected.map(({ hanzi }) => hanzi);
  });
  expect(heard).toEqual(lines.map(({ hanzi }) => hanzi));
 });

 it("lists the three textbooks with their names and covers", () => {
  expect(books.map(({ id, title, cover }) => ({ id, title, cover }))).toEqual([
   { id: "nhip-cau", title: "Nhịp cầu Hán ngữ", cover: { glyph: "桥", tone: "accent" } },
   { id: "tm3", title: "Hán thương mại 3", cover: { glyph: "商", tone: "warning" } },
   { id: "nghe-han-ngu-3", title: "Nghe Hán ngữ 3", cover: { glyph: "听", tone: "info" } },
  ]);
 });

 it("keeps the address, name, kind, lesson and length of all 71 tracks", () => {
  const lines = books.map((book) => [
   book.id,
   book.tracks.map(
    ({ id, cover, title, kind, lessonNumber, durationSec }) =>
     `${id} | ${cover.glyph} ${title} | ${kind} ${lessonNumber} | ${Math.round(durationSec)}`,
   ),
  ]);
  expect(Object.fromEntries(lines)).toEqual(listed);
  expect(tracks).toHaveLength(71);
  expect(new Set(tracks.map((track) => track.id)).size).toBe(71);
 });

 it("gives every track the name and colour of its book, and what a stored queue needs", () => {
  for (const book of allBooks) {
   for (const track of book.tracks) {
    expect(track).toMatchObject({
     bookId: book.id,
     bookTitle: book.title,
     cover: { tone: book.cover.tone },
    });
    expect(listeningTrackSchema.safeParse(track).success).toBe(true);
   }
  }
 });

 it("knows every track by the lesson that the learner marks in the textbook", () => {
  const lessonIds = new Set(
   [...getCourseTextbookCatalog(), ...getTextbookCatalog()].flatMap((book) =>
    book.lessons.map((lesson) => lesson.id),
   ),
  );
  for (const { tracks: bookTracks, lessons } of allBooks) {
   expect(lessons.flatMap(({ trackIds }) => trackIds)).toEqual(bookTracks.map(({ id }) => id));
   for (const { id } of lessons) expect(lessonIds.has(id), id).toBe(true);
  }
  const lesson = "nhip-cau-lesson-05";
  const tracksOfLesson = allBooks
   .flatMap((book) => book.lessons)
   .flatMap(({ id, trackIds }) => (id === lesson ? trackIds : []));
  expect(tracksOfLesson).toEqual([
   "nhip-cau/l05-text",
   "nhip-cau/l05-reading#nhip-cau-lesson-05-source-562",
   "nhip-cau/l05-reading#nhip-cau-lesson-05-source-578",
   "nhip-cau/l05-reading#nhip-cau-lesson-05-source-620",
   "nhip-cau/l05-vocab",
  ]);
 });

 it("uses the same 59 original recordings and only files that exist", () => {
  const recordings = getTextbookCatalogForBookKeys(["nhip-cau", "tm3", "nghe-han-ngu-3"])
   .flatMap((book) => book.lessons)
   .flatMap(({ bookKey, number }) => getTextbookLesson(bookKey, number)?.sections ?? [])
   .flatMap(({ audio }) => (audio ? [audio.src] : []));
  const sources = [...new Set(tracks.map((track) => track.src))];
  expect(sources).toHaveLength(59);
  expect(sources.toSorted()).toEqual([...new Set(recordings)].toSorted());
  for (const { src } of tracks) expect(existsSync(path.join("public", src)), src).toBe(true);
 });

 it.each([
  ["nhip-cau/l05-text", "/hsk/nhip-cau-han-ngu/5?tab=text"],
  ["nhip-cau/l05-reading#nhip-cau-lesson-05-source-562", "/hsk/nhip-cau-han-ngu/5?tab=text"],
  ["han-thuong-mai-3/l10-text", "/hsk/han-thuong-mai/10?tab=text"],
  ["nghe-han-ngu-3/l02-ext-1", "/skills/nghe-han-ngu-3/2?tab=text#nghe-han-ngu-3-l2-ext-1"],
  // The text tab of this book does not show these questions.
  ["nghe-han-ngu-3/l02-short-abcd", "/skills/nghe-han-ngu-3/2"],
 ])("opens %s at the text of the recording", (id, href) => {
  expect(tracks.find((track) => track.id === id)?.href).toBe(href);
 });
});

describe("the words of the lessons", () => {
 const numbers = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

 it("has a book for every textbook that the learner studies, with its series in the name", () => {
  expect(vocabBooks.map(({ id, title, shortTitle }) => [id, title, shortTitle])).toEqual([
   ["tu-vung-nhip-cau", "Từ vựng Nhịp cầu Hán ngữ", "Nhịp cầu Hán ngữ"],
   ["tu-vung-tm3", "Từ vựng Hán thương mại 3", "Hán thương mại 3"],
   ["tu-vung-doc-hieu", "Từ vựng Đọc hiểu", "Đọc hiểu"],
   ["tu-vung-khau-ngu", "Từ vựng Khẩu ngữ Trung cấp 1", "Khẩu ngữ Trung cấp 1"],
   ["tu-vung-hanyu-q2-shang", "Từ vựng Hán ngữ 2 Thượng", "Hán ngữ 2 Thượng"],
   ["tu-vung-hanyu-q2-xia", "Từ vựng Hán ngữ 2 Hạ", "Hán ngữ 2 Hạ"],
   ["tu-vung-hanyu-q3-shang", "Từ vựng Hán ngữ 3 Thượng", "Hán ngữ 3 Thượng"],
   ["tu-vung-hanyu-q3-xia", "Từ vựng Hán ngữ 3 Hạ", "Hán ngữ 3 Hạ"],
   ["tu-vung-boya-9e-advanced-1", "Từ vựng Boya Cao cấp I", "Boya Cao cấp I"],
   ["tu-vung-boya-9e-advanced-2", "Từ vựng Boya Cao cấp II", "Boya Cao cấp II"],
  ]);
  const studied = getStudyTextbookCatalog().map((book) => `tu-vung-${book.key}`);
  expect(vocabBooks.map((book) => book.id).toSorted()).toEqual(studied.toSorted());
 });

 it("keeps the address of every lesson, which playlists on every device hold", () => {
  const lessons = {
   "nhip-cau": numbers(1, 15),
   tm3: numbers(1, 10),
   "doc-hieu": numbers(1, 18),
   // Its four reviews stand between the lessons and are numbered after them.
   "khau-ngu": [
    ...[...numbers(1, 5), 21],
    ...[...numbers(6, 10), 22],
    ...[...numbers(11, 15), 23],
    ...[...numbers(16, 20), 24],
   ],
   "hanyu-q2-shang": numbers(1, 12),
   "hanyu-q2-xia": numbers(13, 25),
   "hanyu-q3-shang": numbers(1, 12),
   "hanyu-q3-xia": numbers(13, 26),
   "boya-9e-advanced-1": numbers(1, 10),
   "boya-9e-advanced-2": numbers(1, 10),
  };
  const ids = Object.entries(lessons).flatMap(([key, lessonNumbers]) =>
   lessonNumbers.map((number) => `${key}/l${String(number).padStart(2, "0")}-vocab`),
  );
  expect(vocabTracks.map((track) => track.id)).toEqual(ids);
  expect(ids).toHaveLength(138);
 });

 it("counts the words, estimates the time they take and names where they are", () => {
  expect(vocabTracks.reduce((total, { wordCount = 0 }) => total + wordCount, 0)).toBe(8217);
  expect(vocabTracks.find((track) => track.id === "tm3/l01-vocab")).toEqual({
   id: "tm3/l01-vocab",
   src: "/api/hanzihome/textbooks/tm3/lessons/1",
   title: "开户汇款",
   kind: "vocab",
   bookId: "tu-vung-tm3",
   bookTitle: "Từ vựng Hán thương mại 3",
   lessonNumber: 1,
   // An estimate: the clips and the pauses between them take 169 seconds.
   durationSec: expect.closeTo(166, 0),
   wordCount: 29,
   cover: { glyph: "开", tone: "success" },
   href: "/hsk/han-thuong-mai/1?tab=vocab",
  });
 });

 it("shows the character of the book for a lesson without a Chinese title", () => {
  expect(vocabTracks.find((track) => track.id === "doc-hieu/l02-vocab")).toMatchObject({
   title: "UNIT 2 – GIA ĐÌNH VÀ LỄ TẾT",
   cover: { glyph: "读", tone: "success" },
  });
 });
});
