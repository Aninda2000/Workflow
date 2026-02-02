import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('4000'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/workflow_db'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  /** 'subprocess' = run each plugin in a separate Node process (sandbox); '' = in-process */
  USE_PLUGIN_SANDBOX: z.enum(['', 'subprocess']).default('subprocess'),
});

// In development, allow common frontend origins
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : ['http://localhost:3000', 'http://127.0.0.1:3000'];

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten());
  process.exit(1);
}

const baseConfig = parsed.data;
export const config = {
  ...baseConfig,
  CORS_ORIGIN: baseConfig.NODE_ENV === 'development' ? corsOrigins : baseConfig.CORS_ORIGIN,
};
export type Config = z.infer<typeof envSchema>;
