import type { User } from "@supabase/supabase-js";
import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { defaultAppLocale, isAppLocale, localizePathname } from "@/i18n/config";
import type { createClient } from "@/lib/supabase/client";
import type { JsonFieldValue } from "@/types/json";

type BrowserSupabaseClient = ReturnType<typeof createClient>;

function readMetadataText(user: User | null | undefined, keys: string[]) {
 for (const key of keys) {
  const value: JsonFieldValue = user?.user_metadata?.[key];
  if (typeof value === "string" && value.trim()) return value.trim();
 }
 return null;
}

export function getAccountProfile(
 user: User | null | undefined,
 options: { missingEmail: string; defaultName: string; locale: string },
) {
 const email = user?.email ?? options.missingEmail;
 const emailName = user?.email?.split("@")[0] || options.defaultName;
 const name = readMetadataText(user, ["full_name", "name", "display_name"]) ?? emailName;
 const avatarCandidate = readMetadataText(user, ["avatar_url", "picture"]);
 const avatarUrl = avatarCandidate?.startsWith("https://") ? avatarCandidate : null;
 const provider =
  typeof user?.app_metadata?.provider === "string" ? user.app_metadata.provider : null;

 return {
  name,
  email,
  avatarUrl,
  initial: name.slice(0, 1).toLocaleUpperCase(options.locale),
  providerLabel: provider === "google" ? "Google" : provider === "email" ? "Email" : "Supabase",
 };
}

export async function signOutOtherSessions({
 supabase,
 onSuccess,
 failedMessage,
 successMessage,
}: {
 supabase: BrowserSupabaseClient;
 onSuccess: () => void;
 failedMessage: string;
 successMessage: string;
}) {
 const { error } = await supabase.auth.signOut({ scope: "others" });

 if (error) {
  toast.error(failedMessage, { description: error.message });
  return;
 }

 onSuccess();
 toast.success(successMessage);
}

export async function signOutLocalSession({
 supabase,
 queryClient,
 locale,
 onSuccess,
 failedMessage,
 successMessage,
}: {
 supabase: BrowserSupabaseClient;
 queryClient: QueryClient | undefined;
 locale: string;
 onSuccess: () => void;
 failedMessage: string;
 successMessage: string;
}) {
 const transition = document.querySelector<HTMLDialogElement>("#zhuo-account-transition");
 if (transition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  transition.showModal();
 }

 try {
  const { error } = await supabase.auth.signOut({ scope: "local" });

  if (error) {
   transition?.close();
   toast.error(failedMessage, { description: error.message });
   return;
  }

  await queryClient?.cancelQueries();
  queryClient?.clear();
  onSuccess();
  toast.success(successMessage);
  const loginPath = localizePathname("/login", isAppLocale(locale) ? locale : defaultAppLocale);
  if (transition?.open) {
   await Promise.allSettled(
    transition.getAnimations({ subtree: true }).map((animation) => animation.finished),
   );
  }
  window.location.replace(loginPath);
 } catch (error) {
  transition?.close();
  throw error;
 }
}
