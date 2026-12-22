"use client";

import { useState, useSyncExternalStore } from "react";

const neverChanges = () => () => {};

/** Whether a component comes up in the browser, and not with the HTML that the page was loaded with. */
export function useOpensInBrowser() {
 const inBrowser = useSyncExternalStore(
  neverChanges,
  () => true,
  () => false,
 );
 // Hydration ends with a render in the browser, but the component opened with the server's HTML.
 const [opensInBrowser] = useState(inBrowser);
 return opensInBrowser;
}
