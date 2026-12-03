import type { ReactNode } from "react";
import { Card } from "@/components/ui/layout/card";

export function VocabReadingSection({
 id,
 title,
 children,
}: {
 id: string;
 title: string;
 children: ReactNode;
}) {
 return (
  <Card variant="section" padding="md" asChild>
   <details id={id} open>
    <summary className="cursor-pointer text-base font-black text-text-primary marker:text-accent-text">
     {title}
    </summary>
    <div className="grid gap-3 pt-3 text-base leading-relaxed text-text-secondary">{children}</div>
   </details>
  </Card>
 );
}
