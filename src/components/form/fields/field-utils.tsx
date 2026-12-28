import { Label } from "@/components/ui/forms/label";
import { Typography } from "@/components/ui/display/typography";
import type { JsonFieldValue } from "@/types/json";
import type { ReactNode } from "react";
import { z } from "zod";

import { cn } from "@/lib/utils";
type OptionalText = z.infer<z.ZodOptional<z.ZodString>>;

export function getFieldError(meta: { isValid: boolean; errors: JsonFieldValue[] }): OptionalText {
 if (meta.isValid || meta.errors.length === 0) return undefined;

 return meta.errors
  .map((error) => String(error))
  .filter(Boolean)
  .join(", ");
}

export function getDescribedBy(...ids: OptionalText[]) {
 const value = ids.filter(Boolean).join(" ");
 return value || undefined;
}

type FieldShellProps = {
 inputId: string;
 label: string;
 /** The label steps back where the texts in the fields are what to read. */
 quietLabel?: boolean;
 required?: boolean;
 description?: ReactNode;
 descriptionId?: string;
 error?: string;
 errorId?: string;
 children: ReactNode;
 className?: string;
};

export function FieldShell({
 inputId,
 label,
 quietLabel = false,
 required,
 description,
 descriptionId,
 error,
 errorId,
 children,
 className,
}: FieldShellProps) {
 return (
  <div className={cn("grid grid-cols-1 gap-2", className)}>
   <Label
    htmlFor={inputId}
    variant="label"
    tone={quietLabel ? "secondary" : "default"}
    weight={quietLabel ? "semibold" : "black"}
    className="gap-1"
   >
    {quietLabel ? <span className="min-w-0 truncate leading-snug">{label}</span> : label}
    {required ? (
     <Typography as="span" tone="danger">
      *
     </Typography>
    ) : null}
   </Label>

   {children}

   {description ? (
    <Typography as="p" id={descriptionId} variant="caption" tone="muted" weight="semibold">
     {description}
    </Typography>
   ) : null}

   {error ? (
    <Typography as="p" id={errorId} role="alert" tone="danger" weight="bold">
     {error}
    </Typography>
   ) : null}
  </div>
 );
}
