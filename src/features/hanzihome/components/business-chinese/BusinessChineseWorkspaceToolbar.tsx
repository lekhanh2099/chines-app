"use client";

import type { ReactNode } from "react";

/** Reader commands and contextual section navigation share the module row. */
export function BusinessChineseDesktopTabActions({
 readerToolbar,
 grammarNavigationMenu,
}: {
 readerToolbar: ReactNode;
 grammarNavigationMenu?: ReactNode;
}) {
 return (
  <>
   {readerToolbar}
   {grammarNavigationMenu}
  </>
 );
}
