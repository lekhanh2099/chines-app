import { z } from "zod";

import { radicalSchema } from "@/features/hanzihome/hanzihome-api.schemas";

import radicalsSeed from "./radicals.json";

const radicalsSchema = z.array(radicalSchema).min(1);

const _radicals: z.output<typeof radicalsSchema>[] = [];

/**
 * Every radical, in the order of the list; validated once. Client code loads this module on demand
 * (`useRadicals`), because it holds the content of all radicals.
 */
export function getRadicals() {
 if (_radicals.length === 0) _radicals.push(radicalsSchema.parse(radicalsSeed));
 const [radicals] = _radicals;
 return radicals;
}
