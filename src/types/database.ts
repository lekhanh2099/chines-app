/**
 * Legacy domain and normalized service types.
 *
 * Use `supabase.generated.ts` for raw database rows. Keep types here only when a service deliberately
 * narrows JSON fields, normalizes nullable columns, or models a non-table response.
 */

import { JsonObjectSchema } from "@/types/json";
import { z } from "zod";
import type { Tables } from "@/types/supabase.generated";
import { ApiKeyProviderSchema } from "@/lib/ai/api-key-providers";

export type DbUserAiPromptSettings = Tables<"user_ai_prompt_settings">;

export const DbUserApiKeySchema = z.object({
 id: z.string(),
 user_id: z.string(),
 provider: ApiKeyProviderSchema,
 label: z.string(),
 masked_key: z.string(),
 encrypted_key: z.string(),
 is_active: z.boolean(),
 priority: z.number(),
 default_model: z.string().nullable(),
 last_validated_at: z.string().nullable(),
 created_at: z.string(),
 updated_at: z.string(),
});
export type DbUserApiKey = z.infer<typeof DbUserApiKeySchema>;

export const NoteCategorySchema = z.enum(["grammar", "vocabulary", "culture", "general"]);
const NoteStatusSchema = z.enum(["draft", "reviewed", "mastered"]);
export const ReadingStatusSchema = z.enum(["inbox", "reading", "completed"]);

export const DbNoteSchema = z.object({
 revision: z.number().int().nonnegative(),
 id: z.string(),
 user_id: z.string(),
 title: z.string(),
 content: JsonObjectSchema,
 reading_content: JsonObjectSchema.nullable(),
 split_view_enabled: z.boolean(),
 tags: z.array(z.string()),
 linked_lesson_id: z.string().nullable(),
 is_published: z.boolean(),
 category: NoteCategorySchema,
 status: NoteStatusSchema,
 short_id: z.string().nullable(),
 created_at: z.string(),
 updated_at: z.string(),
 folder_id: z.string().nullable(),
 reading_status: ReadingStatusSchema.nullable(),
 source_url: z.string().nullable(),
 source_host: z.string().nullable(),
 source_label: z.string().nullable(),
 source_author: z.string().nullable(),
 source_published_at: z.string().nullable(),
 source_captured_at: z.string().nullable(),
});

export type DbNote = z.infer<typeof DbNoteSchema>;

export type NoteCategory = z.infer<typeof NoteCategorySchema>;
export type ReadingStatus = z.infer<typeof ReadingStatusSchema>;
