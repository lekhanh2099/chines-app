import { createElement, useState, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * Runs `steps` one after the other against a hook, each on what the hook returned after the step
 * before, and gives what it returns in the end. The server renderer renders a component again after
 * an update made while rendering, so a test of the state alone needs no DOM.
 */
export function runHook<T>(
 useHook: () => T,
 steps: readonly ((value: T) => void)[] = [],
 Providers?: ComponentType<{ children: ReactNode }>,
): T {
 const values: T[] = [];
 function Probe() {
  const value = useHook();
  const [stepIndex, setStepIndex] = useState(0);
  values[stepIndex] = value;
  const step = steps[stepIndex];
  if (step) {
   step(value);
   setStepIndex(stepIndex + 1);
  }
  return null;
 }
 const probe = createElement(Probe);
 renderToStaticMarkup(Providers ? createElement(Providers, null, probe) : probe);
 const last = values[steps.length];
 if (last === undefined) throw new Error("The hook did not run");
 return last;
}
