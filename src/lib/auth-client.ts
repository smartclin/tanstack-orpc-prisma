import { env } from "node:process";

import { adminClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import type { auth } from "./auth";
import { ac, roles } from "./auth/roles";

export const authClient = createAuthClient({
  baseURL: env.VITE_BASE_URL,
  plugins: [
    adminClient({
      ac,
      roles
    }),
    inferAdditionalFields<typeof auth>()
  ]
});
export type Session = typeof authClient.$Infer.Session;

export const { signIn, signOut, useSession } = authClient;
