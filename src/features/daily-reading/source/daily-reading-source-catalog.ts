import { z } from "zod";

export const dailyReadingSourceIdSchema = z.enum([
 "chinanews",
 "xinhua",
 "people",
 "china",
 "cctv",
 "gmw",
 "ce",
 "youth",
 "cnr",
 "gov",
]);

export type DailyReadingSourceId = z.output<typeof dailyReadingSourceIdSchema>;

type DailyReadingSourceCatalogEntry = {
 id: DailyReadingSourceId;
 publisherLabelZh: string;
 domains: readonly string[];
};

export const dailyReadingSourceCatalog: readonly DailyReadingSourceCatalogEntry[] = [
 {
  id: "chinanews",
  publisherLabelZh: "中国新闻网",
  domains: ["chinanews.com.cn"],
 },
 {
  id: "xinhua",
  publisherLabelZh: "新华网",
  domains: ["xinhuanet.com", "news.cn"],
 },
 {
  id: "people",
  publisherLabelZh: "人民网",
  domains: ["people.com.cn"],
 },
 {
  id: "china",
  publisherLabelZh: "中国网",
  domains: ["china.com.cn"],
 },
 {
  id: "cctv",
  publisherLabelZh: "央视网",
  domains: ["cctv.com"],
 },
 {
  id: "gmw",
  publisherLabelZh: "光明网",
  domains: ["gmw.cn"],
 },
 {
  id: "ce",
  publisherLabelZh: "中国经济网",
  domains: ["ce.cn"],
 },
 {
  id: "youth",
  publisherLabelZh: "中国青年网",
  domains: ["youth.cn"],
 },
 {
  id: "cnr",
  publisherLabelZh: "央广网",
  domains: ["cnr.cn"],
 },
 {
  id: "gov",
  publisherLabelZh: "中国政府网",
  domains: ["gov.cn"],
 },
];

export const defaultDailyReadingSourceIds: readonly DailyReadingSourceId[] =
 dailyReadingSourceCatalog.map((source) => source.id);

export function findDailyReadingSourceByHostname(
 hostname: string,
): DailyReadingSourceCatalogEntry | null {
 const normalized = hostname.toLowerCase();
 return (
  dailyReadingSourceCatalog.find((source) =>
   source.domains.some((domain) => normalized === domain || normalized.endsWith(`.${domain}`)),
  ) ?? null
 );
}

export function domainsForDailyReadingSources(sourceIds: readonly DailyReadingSourceId[]) {
 const selected = new Set(sourceIds);
 return dailyReadingSourceCatalog.flatMap((source) =>
  selected.has(source.id) ? source.domains : [],
 );
}

// Casual reading uses publisher feeds only. Never pass these headlines through lesson discovery.
export const dailyReadingNewsFeeds = [
 {
  language: "vi",
  publisher: "Dân trí",
  host: "dantri.com.vn",
  imageHost: "cdnphoto.dantri.com.vn",
  section: "tech",
  url: "https://dantri.com.vn/rss/cong-nghe.rss",
 },
 {
  language: "vi",
  publisher: "VnExpress",
  host: "vnexpress.net",
  imageHost: "i1-vnexpress.vnecdn.net",
  section: "tech",
  url: "https://vnexpress.net/rss/khoa-hoc-cong-nghe.rss",
 },
 {
  language: "vi",
  publisher: "VnExpress",
  host: "vnexpress.net",
  imageHost: "i1-vnexpress.vnecdn.net",
  section: "world",
  url: "https://vnexpress.net/rss/the-gioi.rss",
 },
 {
  language: "zh",
  publisher: "IT之家",
  host: "www.ithome.com",
  imageHost: "img.ithome.com",
  section: "tech",
  url: "https://www.ithome.com/rss/",
 },
 {
  language: "zh",
  publisher: "量子位",
  host: "www.qbitai.com",
  section: "ai",
  url: "https://www.qbitai.com/feed",
 },
 {
  language: "zh",
  publisher: "中国新闻网",
  host: "www.chinanews.com.cn",
  section: "world",
  url: "https://www.chinanews.com.cn/rss/world.xml",
 },
 {
  language: "en",
  publisher: "WIRED",
  host: "www.wired.com",
  imageHost: "media.wired.com",
  section: "ai",
  url: "https://www.wired.com/feed/tag/ai/latest/rss",
 },
 {
  language: "en",
  publisher: "BBC",
  host: "www.bbc.co.uk",
  imageHost: "ichef.bbci.co.uk",
  section: "tech",
  url: "https://feeds.bbci.co.uk/news/technology/rss.xml",
 },
 {
  language: "en",
  publisher: "BBC",
  host: "www.bbc.co.uk",
  imageHost: "ichef.bbci.co.uk",
  section: "world",
  url: "https://feeds.bbci.co.uk/news/world/rss.xml",
 },
];
