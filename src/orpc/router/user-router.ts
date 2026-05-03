// lib/orpc/routers/user-router.ts
import { getRequestHeaders } from "@tanstack/react-start/server";
import z from "zod";

import { authProcedure, o } from "../init";
import {
  banUser,
  bulkDeleteUsers,
  bulkUpdateUsers,
  createUser,
  deleteUser,
  exportUsers,
  getUserById,
  getUserCount,
  listUserAccounts,
  listUserSessions,
  listUsers,
  revokeAllUserSessions,
  revokeUserSession,
  setUserRole,
  unbanUser,
  updateUser
} from "../procedures/user-procedure";

export const userRouter = {
  getPublicProfile: o.input(z.object({ userId: z.string() })).handler(async ({ input, context }) => {
    const user = await context.db.user.findUnique({
      where: { id: input.userId },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        createdAt: true
      }
    });

    if (!user) {
      throw new Error("USER_NOT_FOUND");
    }

    return user;
  }),

  // Protected - requires auth
  getMe: authProcedure.handler(async ({ context }) => {
    return context.user; // Fully typed
  }),

  // Protected with specific checks
  updateProfile: authProcedure.input(z.object({ name: z.string() })).handler(async ({ input, context }) => {
    const updated = await context.auth?.api.updateUser({
      body: { name: input.name },
      headers: getRequestHeaders() // Pass headers for cookie handling
    });
    return updated;
  }),
  // Core operations
  create: createUser,
  list: listUsers,
  getById: getUserById,
  update: updateUser,
  delete: deleteUser,
  getCount: getUserCount,

  // Account & session management
  listAccounts: listUserAccounts,
  listSessions: listUserSessions,
  revokeSession: revokeUserSession,
  revokeAllSessions: revokeAllUserSessions,

  // Role & status management
  setRole: setUserRole,
  ban: banUser,
  unban: unbanUser,

  // Bulk operations
  bulkUpdate: bulkUpdateUsers,
  bulkDelete: bulkDeleteUsers,

  // Export
  export: exportUsers
};

export type UserRouter = typeof userRouter;
