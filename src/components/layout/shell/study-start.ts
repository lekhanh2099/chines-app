import { defaultAppLocale, localizePathname } from "@/i18n/config";

/**
 * Holds the learner whose study screen this window of the app has returned to. Without a network
 * every link loads a new page, which must not look like another start of the app.
 */
export const startedKey = "hanzihome:study-started";
/** The value of `startedKey` while the script below is on its way to a study page. */
export const startedByScript = "script";

// Read before it is known who is signed in, so the sign-in page forgets both.
/** The address that the next start opens. */
const nextStartKey = "hanzihome:next-start:v1";
/** The passage at which the next page that shows it begins. */
export const readingPlaceKey = "hanzihome:reading-place";

export function rememberNextStart(storage: Storage, href: string) {
 storage.setItem(nextStartKey, localizePathname(href, defaultAppLocale));
}

export function forgetNextStart(storage: Storage) {
 storage.removeItem(nextStartKey);
}

const script = {
 nextStartKey: JSON.stringify(nextStartKey),
 readingPlaceKey: JSON.stringify(readingPlaceKey),
 startedKey: JSON.stringify(startedKey),
 startedByScript: JSON.stringify(startedByScript),
 home: JSON.stringify(localizePathname("/", defaultAppLocale)),
 login: JSON.stringify(localizePathname("/login", defaultAppLocale)),
};

/**
 * Runs before a page is drawn. When the installed app starts at home, it goes straight on to the
 * study page, so that the home page and its files are not loaded and shown first. A home page that
 * was saved on the device says nothing about the connection: that start is left to
 * `StudyResumeAgent`, which looks whether the study page can be opened. Only a signed-out learner is
 * shown the sign-in page.
 */
export const STUDY_START_SCRIPT = `(function(){try{
if(location.pathname===${script.login}){localStorage.removeItem(${script.nextStartKey});localStorage.removeItem(${script.readingPlaceKey});return}
var next=localStorage.getItem(${script.nextStartKey}),page=document.documentElement;
if(!next)return;
if(location.pathname+location.search+location.hash!==${script.home}||page.hasAttribute("data-saved-page"))return;
if(sessionStorage.getItem(${script.startedKey})!==null)return;
if(!matchMedia("(display-mode: standalone)").matches&&navigator.standalone!==true)return;
localStorage.removeItem(${script.nextStartKey});
sessionStorage.setItem(${script.startedKey},${script.startedByScript});
page.hidden=true;
location.replace(next)
}catch{}})()`;
