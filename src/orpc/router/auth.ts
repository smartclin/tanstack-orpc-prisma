// src/orpc/routers/auth.ts
import { getRequestHeaders, setResponseHeader } from "@tanstack/react-start/server";
import { APIError } from "better-auth";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { NewUserSchema, UserRoleSchema, UserSchema } from "@/schemas";
import { CredentialSchema, TokenSchema } from "@/schemas/auth";

import { authProcedure, o, pub } from "../init"; // Fixed: removed duplicate authProcedure

// Custom schema with proper role type for ORPC
const UserSchemaWithRole = UserSchema.extend({
  role: UserRoleSchema.optional() as z.ZodType<"admin" | "staff" | "doctor" | "patient" | undefined>
});

export const signup = pub
  .route({
    method: "POST",
    path: "/auth/signup",
    summary: "Sign up a new user",
    tags: ["Authentication"]
  })
  .input(NewUserSchema)
  .output(UserSchemaWithRole)
  .handler(async ({ input }) => {
    const headers = getRequestHeaders();

    const result = await auth.api.signUpEmail({
      body: {
        email: input.email,
        password: input.password,
        name: input.name ?? ""
      },
      headers,
      returnHeaders: true
    });

    // Forward Set-Cookie headers to client
    const cookies = result.headers.getSetCookie();
    if (cookies?.length) {
      for (const cookie of cookies) {
        setResponseHeader("Set-Cookie", cookie);
      }
    }

    const user = result.response.user;

    return user as z.infer<typeof UserSchemaWithRole>;
  });

export const signin = pub
  .route({
    method: "POST",
    path: "/auth/signin",
    summary: "Sign in a user",
    tags: ["Authentication"]
  })
  .input(CredentialSchema)
  .output(TokenSchema)
  .handler(async ({ input }) => {
    const headers = getRequestHeaders();

    const result = await auth.api.signInEmail({
      body: {
        email: input.email,
        password: input.password
      },
      headers,
      returnHeaders: true
    });

    // Forward Set-Cookie headers
    const cookies = result.headers.getSetCookie();
    if (cookies?.length) {
      for (const cookie of cookies) {
        setResponseHeader("Set-Cookie", cookie);
      }
    }

    // Return the session token
    return { token: result.response.token };
  });

export const me = authProcedure
  .route({
    method: "GET",
    path: "/auth/me",
    summary: "Get the current user",
    tags: ["Authentication"]
  })
  .output(UserSchemaWithRole)
  .handler(async ({ context }) => {
    // User is already available from context (set by your createContext)
    if (!context.user) {
      throw new Error("UNAUTHORIZED");
    }

    return context.user as z.infer<typeof UserSchemaWithRole>;
  });

// Procedure for revoking a session (for your SessionActions component)
export const revokeSession = authProcedure
  .route({
    method: "POST",
    path: "/auth/sessions/revoke",
    summary: "Revoke a user session",
    tags: ["Authentication", "Sessions"]
  })
  .input(
    z.object({
      sessionToken: z.string()
    })
  )
  .output(
    z.object({
      success: z.boolean(),
      message: z.string().optional()
    })
  )
  .handler(async ({ input, context }) => {
    if (!context.user) {
      throw new Error("UNAUTHORIZED");
    }

    try {
      const headers = getRequestHeaders();

      // Call your existing revokeUserSession function
      // Make sure this matches your actual implementation
      await auth.api.revokeSession({
        body: {
          token: input.sessionToken
        },
        headers
      });

      return {
        success: true,
        message: "Session revoked successfully"
      };
    } catch (error) {
      if (error instanceof APIError) {
        throw new Error(error.message);
      }
      throw error;
    }
  });

// Consolidated router with all auth procedures
export const authRouter = o.router({
  signUp: signup, // Added signup as well
  signIn: signin,
  me: me,
  revokeSession: revokeSession
});
