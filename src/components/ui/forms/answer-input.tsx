"use client";

import * as React from "react";

import { Input, type InputProps } from "@/components/ui/forms/input";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { cn } from "@/lib/utils";

/**
 * An `Input` for a typed exercise answer. Chrome on Android puts a bar with saved passwords, cards and
 * addresses above the keyboard for every text field, whatever `autocomplete` says, but not for a search
 * field. Computers keep a text field, because Escape empties a search field there.
 */
const AnswerInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type">>(
 ({ className, ...props }, ref) => {
  const isTouchDevice = useCoarsePointer();
  return (
   <Input
    ref={ref}
    type={isTouchDevice ? "search" : "text"}
    className={cn("[&::-webkit-search-cancel-button]:hidden", className)}
    {...props}
   />
  );
 },
);
AnswerInput.displayName = "AnswerInput";

export { AnswerInput };
