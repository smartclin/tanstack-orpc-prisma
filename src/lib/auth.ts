import { APIError, betterAuth, generateId } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, customSession } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";

import { prisma } from "#/db";

import { ac, roles } from "./auth/roles";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql"
  }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
    requireEmailVerification: false // Set true if you add email verification
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!
    }
  },
  experimental: { joins: true },

  user: {
    modelName: "user", // Matches Prisma model
    additionalFields: {
      isAdmin: {
        type: "boolean",
        required: false,
        defaultValue: false
      },
      clinicId: {
        type: "string",
        required: false,
        input: false
      },
      phone: {
        type: "string",
        required: false,
        input: true
      }
    },
    deleteUser: {
      enabled: true
    },
    changeEmail: {
      enabled: true
    }
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "email-password"]
    }
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
    cookieCache: {
      enabled: true, // Enable cookie caching for faster session reads
      maxAge: 5 * 60 // 5 minutes
    }
  },
  databaseHooks: {
    user: {
      create: {
        before: async user => {
          const email = user.email?.trim().toLowerCase();
          if (!(email && EMAIL_REGEX.test(email))) {
            throw new APIError("BAD_REQUEST", {
              message: "Invalid email format"
            });
          }
          return {
            data: {
              ...user,
              email,
              name: user.name?.trim() || "Unnamed User",
              role: "patient",
              isAdmin: false
            }
          };
        }
      }
    }
  },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    window: 60,
    max: 100,
    storage: "database",
    modelName: "rateLimit"
  },
  advanced: {
    database: {
      generateId: () => generateId(),
      defaultFindManyLimit: 100
    },
    useSecureCookies: false,
    cookiePrefix: "auth",
    crossSubDomainCookies: {
      enabled: true,
      domain: "localhost"
    }
  },

  plugins: [
    customSession(async ({ user, session }) => {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: {
          role: true,
          clinicMembers: {
            select: {
              userId: true,
              role: true,
              user: {
                select: {
                  name: true
                }
              }
            }
          }
        }
      });

      const primaryClinic = dbUser?.clinicMembers?.length ? dbUser.clinicMembers[0] : null;

      return {
        ...session,
        user: {
          ...user,
          role: dbUser?.role ?? "PATIENT",
          clinic: primaryClinic
            ? {
                id: primaryClinic.userId,
                name: primaryClinic.user.name
              }
            : undefined
        }
      };
    }),
    tanstackStartCookies(),
    admin({
      ac,
      roles,
      adminRoles: ["admin"] // only "admin" gets full admin access
    })
  ]
});

// Export types for oRPC and client usage
export type Auth = typeof auth;
export type AuthSession = typeof auth.$Infer.Session;
export type User = typeof auth.$Infer.Session.user;
