import { z } from "zod";

import { readingPlaceKey } from "@/components/layout/shell/study-start";
import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

/** A passage is the one being read when it starts closest to this line of the scroll area. */
const readingLine = { share: 0.25, maxPx: 160 };

export function readingLineOffset(scrollAreaHeight: number) {
 return Math.min(readingLine.maxPx, scrollAreaHeight * readingLine.share);
}

const readingPlace = {
 key: readingPlaceKey,
 version: 1,
 schema: z.strictObject({ documentId: z.string(), segmentId: z.string() }),
 fallback: { documentId: "", segmentId: "" },
};

/** The passage of the text that was read last on this device. */
export function readReadingPlace() {
 return readVersionedStorage(getBrowserStorage(), readingPlace);
}

/** Keeps the passage for the next time that its text is loaded with a page. */
export function rememberReadingPlace(place: z.input<typeof readingPlace.schema>) {
 writeVersionedStorage(getBrowserStorage(), readingPlace, place);
}

// A link to a passage names it in the address, see `buildReaderSourceHref`.
const readPlace = `var link=new URLSearchParams(location.search),place=link.get("paragraph")
?{documentId:link.get("document"),segmentId:link.get("paragraph")}
:JSON.parse(localStorage.getItem(${JSON.stringify(readingPlaceKey)})).data;
if(place.documentId!==text.getAttribute("data-reader-content"))return;`;

/**
 * Stand before and behind a text in the HTML of a page and run while the browser reads it, seconds
 * before a slow phone has the app running. The browser draws a long text before it has all of it, so
 * the text stays hidden until it can stand at the passage that the learner left or that a link names.
 */
export const READING_PLACE_SCRIPTS = {
 before: `(function(){var text=document.currentScript.parentElement;try{
${readPlace}
text.setAttribute("style","visibility:hidden")
}catch{}})()`,
 behind: `(function(){var text=document.currentScript.parentElement;text.removeAttribute("style");try{
${readPlace}
var passage=text.querySelector('[data-reader-segment="'+CSS.escape(place.segmentId)+'"]'),area=text;
while(area&&(area.scrollHeight<=area.clientHeight||!/auto|scroll/.test(getComputedStyle(area).overflowY)))area=area.parentElement;
area.scrollTop+=passage.getBoundingClientRect().top-area.getBoundingClientRect().top-Math.min(${readingLine.maxPx},area.clientHeight*${readingLine.share})
}catch{}})()`,
};
