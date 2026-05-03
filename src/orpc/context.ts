// server/orpc.ts

import { getRequestHeaders } from "@tanstack/react-start/server";

import { prisma } from "#/db"; // Your Prisma client
import { auth } from "#/lib/auth"; // Your Better-auth instance
import type { AuthSession } from "@/lib/auth";
import type { Logger } from "@/types";

export type OrpcContext = {
  session?: AuthSession | null;
  auth?: typeof auth;
  user?: AuthSession["user"] | null;
  db: typeof prisma;
  clinic?: AuthSession["user"]["clinic"] | null;
  logger: Logger;
  requestId?: string | undefined;
  isAuthenticated?: boolean;
  ip?: string | undefined;
  userAgent?: string | undefined;
  headers: Headers;
  operation?: { name: string };
  request?: { url?: string };
};

export type CreateContextOptions = {
  logger: Logger;
};

export async function createContext(logger: Logger): Promise<OrpcContext> {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });

  return {
    db: prisma, // Injected automatically
    user: session?.user ?? null,
    session: session ?? null,
    clinic: session?.user?.clinic ?? null,
    logger, // Injected from Logtape
    requestId: headers.get("x-request-id") ?? undefined,
    ip: headers.get("x-forwarded-for") ?? headers.get("x-real-ip") ?? undefined,
    userAgent: headers.get("user-agent") ?? undefined,
    isAuthenticated: !!session?.user,
    headers
  };
}
