import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Typography } from "@/components/ui/display/typography";
type ComparisonRow = { key: string; title: string; body?: string; example?: string };

export function ComparisonGroup({ title, rows }: { title: string; rows: ComparisonRow[] }) {
 return (
  <div className="grid gap-2">
   <Typography
    as="h4"
    variant="cardTitle"
    tone="muted"
    weight="black"
    tracking="wide"
    transform="uppercase"
   >
    {title}
   </Typography>
   <div className="grid divide-y divide-border-default/70">
    {rows.map((row) => (
     <div key={row.key} className="grid gap-1 py-2 first:pt-0 last:pb-0">
      <StudyInstructionText tone="default" weight="black">
       {row.title}
      </StudyInstructionText>
      {row.body && <StudyInstructionText>{row.body}</StudyInstructionText>}
      {row.example && <StudyInstructionText tone="muted">{row.example}</StudyInstructionText>}
     </div>
    ))}
   </div>
  </div>
 );
}
