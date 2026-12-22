import type { AppLocale } from "./config";
import type { viMessages } from "./vi-messages";

export type AppMessages = typeof viMessages;

const messageLoaders: Record<AppLocale, () => Promise<AppMessages>> = {
 vi: async () => (await import("./vi-messages")).viMessages,
};

export function loadAppMessages(locale: AppLocale) {
 return messageLoaders[locale]();
}
