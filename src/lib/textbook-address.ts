/**
 * What `?tab=` can open in a lesson. The browser switches tabs on its own; a page that is loaded with
 * one of them comes from an address that ends in the tab, so that it shows the tab from the start.
 */
export const textbookLessonTabs: readonly string[] = [
 "overview",
 "core",
 "text",
 "notes",
 "vocab",
 "review",
 "grammar",
 "practice",
 "translation",
 "dictation",
];

/**
 * Every lesson of these books has a page of its own that is built before anyone opens it:
 * `/hsk/doc-hieu/4` is the fourth lesson of the book `/hsk/doc-hieu`. The server renders the page of
 * an open tab with the address that ends in the tab, while the browser shows the one of the lesson.
 * On Vercel the slash before that tab is encoded: `/hsk/doc-hieu/4%2Fvocab`.
 */
const bookOrLessonPath = new RegExp(
 `^(/hsk/(?:han-thuong-mai|nhip-cau-han-ngu|doc-hieu|khau-ngu-tc1)|/skills/nghe-han-ngu-3|/textbooks/[a-z0-9_-]+)(?:/\\d+(?:(?:/|%2F)(?:${textbookLessonTabs.join("|")}))?)?$`,
 "u",
);

/** The book that a lesson page belongs to. Any other path stays as it is. */
export function textbookPath(pathname: string) {
 return bookOrLessonPath.exec(pathname)?.[1] ?? pathname;
}

/** Links from before lessons had their own pages name the lesson in the query: `?lesson=4`. */
export function currentTextbookHref(href: string) {
 const [pathname = "", search] = href.split("?");
 const params = new URLSearchParams(search);
 const lesson = params.get("lesson") ?? "";
 if (!bookOrLessonPath.test(pathname) || !/^\d+$/u.test(lesson)) return href;

 params.delete("book");
 params.delete("lesson");
 const lessonPath = `${textbookPath(pathname)}/${Number(lesson)}`;
 return params.size > 0 ? `${lessonPath}?${params}` : lessonPath;
}
