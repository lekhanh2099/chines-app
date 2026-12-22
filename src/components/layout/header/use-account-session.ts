"use client";

import { useContext, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";

import { useOptionalClientSession } from "@/components/providers/QueryProvider";

import { getAccountProfile, signOutLocalSession, signOutOtherSessions } from "./profile-account";

/** Identity and sign-out commands shared by the sidebar menu, Settings and the phone account page. */
export function useAccountSession() {
 const locale = useLocale();
 const t = useTranslations("Shell.profile");
 const session = useOptionalClientSession();
 const queryClient = useContext(QueryClientContext);
 const [isSigningOutOthers, setIsSigningOutOthers] = useState(false);
 const [isSigningOut, setIsSigningOut] = useState(false);
 const user = session?.user ?? null;

 const signOutOthers = async () => {
  if (!session || isSigningOutOthers) return;
  setIsSigningOutOthers(true);
  try {
   await signOutOtherSessions({
    supabase: session.supabase,
    onSuccess: () => undefined,
    failedMessage: t("logoutOthersFailed"),
    successMessage: t("logoutOthersSuccess"),
   });
  } finally {
   setIsSigningOutOthers(false);
  }
 };

 const signOut = async () => {
  if (!session || isSigningOut) return;
  setIsSigningOut(true);
  try {
   await signOutLocalSession({
    supabase: session.supabase,
    queryClient,
    locale,
    onSuccess: () => undefined,
    failedMessage: t("logoutFailed"),
    successMessage: t("logoutSuccess"),
   });
  } finally {
   setIsSigningOut(false);
  }
 };

 return {
  hasUser: user !== null,
  profile: getAccountProfile(user, {
   missingEmail: t("missingEmail"),
   defaultName: t("defaultName"),
   locale,
  }),
  canSignOutOthers: session !== null && !isSigningOutOthers,
  canSignOut: session !== null && !isSigningOut,
  signOutOthers,
  signOut,
 };
}
