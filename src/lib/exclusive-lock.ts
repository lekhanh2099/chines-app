const queueTails = new Map<string, Promise<void>>();

/**
 * Runs one operation at a time per `name`: across the tabs of a browser with Web Locks, within this
 * tab in any other browser.
 */
export async function runExclusively<T>(name: string, operation: () => Promise<T>): Promise<T> {
 if (typeof navigator !== "undefined" && navigator.locks) {
  return navigator.locks.request(name, operation);
 }
 const previous = queueTails.get(name) ?? Promise.resolve();
 const next = previous.then(operation, operation);
 const tail = next.then(
  () => {},
  () => {},
 );
 queueTails.set(name, tail);
 try {
  return await next;
 } finally {
  if (queueTails.get(name) === tail) queueTails.delete(name);
 }
}
