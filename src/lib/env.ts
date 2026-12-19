import "server-only";
import { z } from "zod";

// An empty value in .env counts as not set.
function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess((v) => (v === "" ? undefined : v), schema.optional());
}

const schema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
  BETTER_AUTH_URL: z.url(),
  // Optional so the app still starts before you have these accounts.
  PAYSTACK_SECRET_KEY: optional(
    z.string().startsWith("sk_", "must start with sk_"),
  ),
  PAYSTACK_WEBHOOK_SECRET: optional(
    z.string().startsWith("whsec_", "must start with whsec_"),
  ),
  RESEND_API_KEY: optional(z.string().startsWith("re_", "must start with re_")),
  EMAIL_FROM: optional(z.string()),
  MUX_TOKEN_ID: optional(z.string()),
  MUX_TOKEN_SECRET: optional(z.string()),
  MUX_SIGNING_KEY_ID: optional(z.string()),
  MUX_SIGNING_PRIVATE_KEY: optional(z.string()),
  MUX_WEBHOOK_SECRET: optional(z.string()),
  MAX_STUDENT_VIDEO_SECONDS: optional(
    z.coerce.number().int().min(10).max(7200),
  ),
  CRON_SECRET: optional(z.string().min(16, "must be at least 16 characters")),
  // Neon Object Storage (S3-compatible). Used for course covers, lesson images and thumbnails.
  STORAGE_ENDPOINT: optional(z.url()),
  STORAGE_REGION: optional(z.string()),
  STORAGE_BUCKET: optional(z.string()),
  STORAGE_ACCESS_KEY_ID: optional(z.string()),
  STORAGE_SECRET_ACCESS_KEY: optional(z.string()),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(
    `Invalid environment variables. Check your .env file against .env.example.\n${z.prettifyError(parsed.error)}`,
  );
}

export const env = parsed.data;
