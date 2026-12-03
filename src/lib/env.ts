import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  EMAILJS_SERVICE_ID: z.string().optional(),
  EMAILJS_TEMPLATE_ID: z.string().optional(),
  EMAILJS_NOTIFY_TEMPLATE_ID: z.string().optional(),
  EMAILJS_PUBLIC_KEY: z.string().optional(),
  EMAILJS_PRIVATE_KEY: z.string().optional(),
  /** "console" logs emails instead of sending them (local demos only, never a real deployment). */
  EMAIL_TRANSPORT: z.enum(["emailjs", "console"]).optional(),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
});

let cached: z.infer<typeof schema> | undefined;

/** Validated server env. Read lazily so `next build` doesn't need secrets. */
export function env() {
  cached ??= schema.parse(process.env);
  return cached;
}
