"use client";

import { startTransition, useEffect, useState } from "react";

/**
 * A browser value for a provider that wraps whole pages: `undefined` while the server HTML
 * hydrates, then the value and its changes.
 *
 * `useSyncExternalStore` would apply the first value synchronously. When a provider above the page's
 * Suspense boundary does that, React hydrates everything behind the boundary in one blocking task
 * instead of in small steps. `subscribe` and `getValue` must be stable.
 */
export function useClientValue<Value>(
 subscribe: (onChange: () => void) => () => void,
 getValue: () => Value,
) {
 const [value, setValue] = useState<Value>();

 useEffect(() => {
  const update = () => startTransition(() => setValue(getValue()));
  update();
  return subscribe(update);
 }, [getValue, subscribe]);

 return value;
}
