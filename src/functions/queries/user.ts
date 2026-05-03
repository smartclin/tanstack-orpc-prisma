import { queryOptions } from "@tanstack/react-query";

import { client } from "../../orpc/client";
import type { UserRole } from "../../schemas";

export const listUsersQueryOptions = (data: { page?: number; pageSize?: number; search?: string; role?: UserRole }) =>
  queryOptions({
    queryFn: () => client.user.list(data),
    queryKey: ["users", data]
  });

export const getUserCountQueryOptions = () =>
  queryOptions({
    queryFn: () => client.user.getCount({}),
    queryKey: ["user_count"]
  });

export const getUserByIdQueryOptions = (data: { userId: string }) =>
  queryOptions({
    queryFn: () => client.user.getById(data),
    queryKey: ["users", data.userId]
  });

export const listUserSessionsQueryOptions = (data: { userId: string }) =>
  queryOptions({
    queryFn: () => client.user.listSessions(data),
    queryKey: ["user_sessions", data.userId]
  });

export const listUserAccountsQueryOptions = () =>
  queryOptions({
    queryFn: () => client.user.listAccounts({}),
    queryKey: ["auth_user_accounts"]
  });
