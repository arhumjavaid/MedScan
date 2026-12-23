import { z } from 'zod';

const optional = z.string().trim().optional().transform((v) => v || undefined);

const schema = z.object({
  RECOGNITION_PROVIDER: z.preprocess((v) => v || undefined, z.enum(['gemini', 'groq', 'mock']).optional()),
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: optional.transform((v) => v ?? 'gemini-3.6-flash'),
  GROQ_API_KEY: optional,
  GROQ_MODEL: optional.transform((v) => v ?? 'qwen/qwen3.8-27b'),
  // Groq's free plan refuses requests above 1000 output tokens. Leave blank on a paid plan.
  GROQ_MAX_OUTPUT_TOKENS: z.preprocess((v) => v || undefined, z.coerce.number().int().positive().optional()),
  SUPABASE_URL: optional,
  SUPABASE_SECRET_KEY: optional,
  CRON_SECRET: optional,
  SCANS_PER_IP_PER_HOUR: z.coerce.number().int().positive().default(20),
  SCANS_PER_DAY_TOTAL: z.coerce.number().int().positive().default(500),
});

export type Config = z.infer<typeof schema>;
export const loadConfig = (env: Record<string, string | undefined> = process.env): Config => schema.parse(env);

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // keep in step with the storage bucket limit
