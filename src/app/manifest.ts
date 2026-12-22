import type { MetadataRoute } from "next";

import { defaultAppLocale, localizePathname } from "@/i18n/config";

export default function manifest(): MetadataRoute.Manifest {
 return {
  name: "Chinese Learning Workspace",
  short_name: "Study workspace",
  description: "A focused workspace for learning Chinese.",
  lang: defaultAppLocale,
  // The identity of apps installed before the start page named its locale.
  id: "/",
  scope: "/",
  start_url: localizePathname("/", defaultAppLocale),
  display: "standalone",
  background_color: "#111C3A",
  theme_color: "#111C3A",
  icons: [
   {
    src: "/icon/192.png",
    sizes: "192x192",
    type: "image/png",
    purpose: "any",
   },
   {
    src: "/icon/512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "any",
   },
   {
    src: "/icon/maskable.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
   },
  ],
 };
}
