import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import { listeningTrackSchema } from "../model/listening-track.schemas";
import { getListeningBooks } from "./listening-catalog.server";

const books = getListeningBooks();
const tracks = books.flatMap((book) => book.tracks);

/** Playlists on every device hold these ids: one may be added, but none may change or go. */
const listed = {
 "nhip-cau": [
  "nhip-cau/l01-text | 希 我的“希望工程” | text 1 | 337",
  "nhip-cau/l02-text | 差 差不多先生传 | text 2 | 300",
  "nhip-cau/l03-text | 记 我记忆中的两个女孩 | text 3 | 338",
  "nhip-cau/l04-text | 醉 醉人的春夜 | text 4 | 326",
  "nhip-cau/l05-text | 话 话说“面的” | text 5 | 334",
  "nhip-cau/l05-reading | 投 投诉拒载 | reading 5 | 352",
  "nhip-cau/l06-text | 眼 眼光 | text 6 | 455",
  "nhip-cau/l06-reading | 胡 胡适的白话电报 | reading 6 | 413",
  "nhip-cau/l07-text | 吸 吸烟者的烦恼 | text 7 | 338",
  "nhip-cau/l07-reading | 烟 烟酒不分家 | reading 7 | 269",
  "nhip-cau/l08-text | 广 广告与顾客 | text 8 | 434",
  "nhip-cau/l09-text | 李 李群求职记 | text 9 | 445",
  "nhip-cau/l09-reading | 招 招聘考试 | reading 9 | 428",
  "nhip-cau/l10-text | 写 写在助残日之前 | text 10 | 410",
  "nhip-cau/l11-text | 热 热爱绿色 | text 11 | 326",
  "nhip-cau/l11-reading | 保 保护黄河 | reading 11 | 409",
  "nhip-cau/l12-text | 买 买彩票 | text 12 | 411",
  "nhip-cau/l12-reading | 八 八万元奖金应该属于谁 | reading 12 | 557",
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
 it("lists the three textbooks with their names and covers", () => {
  expect(books.map(({ tracks: _tracks, ...book }) => book)).toEqual([
   { id: "nhip-cau", title: "Nhịp cầu Hán ngữ", cover: { glyph: "桥", tone: "accent" } },
   { id: "tm3", title: "Hán thương mại 3", cover: { glyph: "商", tone: "warning" } },
   { id: "nghe-han-ngu-3", title: "Nghe Hán ngữ 3", cover: { glyph: "听", tone: "info" } },
  ]);
 });

 it("keeps the address, name, kind, lesson and length of all 59 recordings", () => {
  const lines = books.map((book) => [
   book.id,
   book.tracks.map(
    ({ id, cover, title, kind, lessonNumber, durationSec }) =>
     `${id} | ${cover.glyph} ${title} | ${kind} ${lessonNumber} | ${Math.round(durationSec)}`,
   ),
  ]);
  expect(Object.fromEntries(lines)).toEqual(listed);
  expect(tracks).toHaveLength(59);
 });

 it("gives every track the name and colour of its book, and what a stored queue needs", () => {
  for (const book of books) {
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

 it("lists every recording of these books exactly once, and only files that exist", () => {
  const recordings = getTextbookCatalogForBookKeys(["nhip-cau", "tm3", "nghe-han-ngu-3"])
   .flatMap((book) => book.lessons)
   .flatMap(({ bookKey, number }) => getTextbookLesson(bookKey, number)?.sections ?? [])
   .flatMap(({ audio }) => (audio ? [audio.src] : []));
  expect(tracks.map((track) => track.src).toSorted()).toEqual([...new Set(recordings)].toSorted());
  for (const { src } of tracks) expect(existsSync(path.join("public", src)), src).toBe(true);
 });

 it.each([
  ["nhip-cau/l05-text", "/hsk/nhip-cau-han-ngu/5?tab=text"],
  ["nhip-cau/l05-reading", "/hsk/nhip-cau-han-ngu/5?tab=text"],
  ["han-thuong-mai-3/l10-text", "/hsk/han-thuong-mai/10?tab=text"],
  ["nghe-han-ngu-3/l02-ext-1", "/skills/nghe-han-ngu-3/2?tab=text#nghe-han-ngu-3-l2-ext-1"],
  // The text tab of this book does not show these questions.
  ["nghe-han-ngu-3/l02-short-abcd", "/skills/nghe-han-ngu-3/2"],
 ])("opens %s at the text of the recording", (id, href) => {
  expect(tracks.find((track) => track.id === id)?.href).toBe(href);
 });
});
