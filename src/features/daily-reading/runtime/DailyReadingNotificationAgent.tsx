"use client";

import { useEffect, useState, type ReactNode } from "react";

import { startLate } from "@/lib/start-late";

/**
 * Watches the background work of daily reading on every page. Watching starts with reading all
 * saved articles, which is too much work for the start of a page that shows none of them.
 */
export function DailyReadingNotificationAgent() {
 const [reporter, setReporter] = useState<ReactNode>(null);

 useEffect(
  () =>
   startLate(async (signal) => {
    const { DailyReadingNotificationReporter } = await import("./DailyReadingNotificationReporter");
    if (!signal.aborted) setReporter(<DailyReadingNotificationReporter />);
   }),
  [],
 );

 return reporter;
}
