"use client";

import { useState, type ComponentProps } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/display/avatar";

import type { getAccountProfile } from "./profile-account";

export function AccountAvatar({
 profile,
 size,
}: {
 profile: ReturnType<typeof getAccountProfile>;
 size: ComponentProps<typeof Avatar>["size"];
}) {
 const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

 return (
  <Avatar size={size} tone="accent">
   {profile.avatarUrl && failedAvatarUrl !== profile.avatarUrl ? (
    <AvatarImage
     src={profile.avatarUrl}
     alt=""
     referrerPolicy="no-referrer"
     onError={() => setFailedAvatarUrl(profile.avatarUrl)}
    />
   ) : null}
   <AvatarFallback>{profile.initial}</AvatarFallback>
  </Avatar>
 );
}
