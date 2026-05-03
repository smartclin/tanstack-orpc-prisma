import { z } from "zod";

import { UserSchema } from "./zod";

export const CredentialSchema = z.object({
  email: z.email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters")
});

export const TokenSchema = z.object({
  token: z.string()
});

export type CredentialInput = z.infer<typeof CredentialSchema>;
export type TokenOutput = z.infer<typeof TokenSchema>;

export const NewUserSchema = UserSchema.pick({ name: true, email: true }).safeExtend({
  password: z.string().min(8, "Password must be at least 8 characters")
});
export type NewUser = z.output<typeof NewUserSchema>;
export type NewUserInput = z.input<typeof NewUserSchema>;
