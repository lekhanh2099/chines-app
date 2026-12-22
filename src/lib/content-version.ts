/** The deployment this code was built for (set by Vercel); empty in development and local builds. */
export const contentVersion = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? "";

/**
 * Address of content that ships with a deployment. Naming the deployment lets the browser keep the
 * answer for good, and the next deployment asks under a new address.
 */
export function versionedContentUrl(url: string) {
 return contentVersion ? `${url}${url.includes("?") ? "&" : "?"}v=${contentVersion}` : url;
}
