import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    SERVER_URL: z.url(),
    STORAGE_TYPE: z.enum(["local", "s3"]),
    S3_REGION: z.string().optional(),
    S3_ENDPOINT: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_BUCKET: z.string().optional()
  },
  client: {
    VITE_BASE_URL: z.url(),
    VITE_IMGPROXY_URL: z.string().optional()
  },
  clientPrefix: "VITE_",
  runtimeEnv: {
    // Database
    DATABASE_URL: process.env.DATABASE_URL,

    // Server Configuration
    SERVER_URL: process.env.SERVER_URL, // Changed from VITE_SERVER_URL to SERVER_URL
    STORAGE_TYPE: process.env.STORAGE_TYPE,

    // S3 Configuration
    S3_REGION: process.env.S3_REGION,
    S3_ENDPOINT: process.env.S3_ENDPOINT,
    S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY,
    S3_BUCKET: process.env.S3_BUCKET,

    // Client
    VITE_BASE_URL: process.env.VITE_BASE_URL,
    VITE_IMGPROXY_URL: process.env.VITE_IMGPROXY_URL
  }
});
