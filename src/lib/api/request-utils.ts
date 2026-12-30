import { z } from "zod";

type Nullable<T> = z.infer<z.ZodNullable<z.ZodType<T>>>;

export function throwIfAborted(signal?: Nullable<AbortSignal>): void {
 if (!signal?.aborted) {
  return;
 }

 throw new DOMException("The operation was aborted.", "AbortError");
}

export function createRequestSignal(
 timeoutMs: number,
 signal?: Nullable<AbortSignal>,
): AbortSignal {
 const timeoutSignal = AbortSignal.timeout(timeoutMs);
 if (!signal) {
  return timeoutSignal;
 }

 if (typeof AbortSignal.any === "function") {
  return AbortSignal.any([signal, timeoutSignal]);
 }

 return signal.aborted ? signal : timeoutSignal;
}
