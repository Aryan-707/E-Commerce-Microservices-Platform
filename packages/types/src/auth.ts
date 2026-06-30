import z from "zod";

export type UserRole = "user" | "admin";

export interface AuthTokenPayload {
  sub: string;
  userId: string;
  email: string;
  username: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  role: UserRole;
  imageUrl: string | null;
  banned: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export const RegisterSchema = z.object({
  firstName: z
    .string({ message: "First name is required!" })
    .min(2, { message: "First name must be at least 2 characters!" })
    .max(50),
  lastName: z
    .string({ message: "Last name is required!" })
    .min(2, { message: "Last name must be at least 2 characters!" })
    .max(50),
  username: z
    .string({ message: "Username is required!" })
    .min(2, { message: "Username must be at least 2 characters!" })
    .max(50),
  email: z.string({ message: "Email address is required!" }).email({
    message: "Invalid email address!",
  }),
  password: z
    .string({ message: "Password is required!" })
    .min(8, { message: "Password must be at least 8 characters!" })
    .max(100),
});

export const LoginSchema = z.object({
  identifier: z
    .string({ message: "Email or username is required!" })
    .min(1, { message: "Email or username is required!" }),
  password: z
    .string({ message: "Password is required!" })
    .min(1, { message: "Password is required!" }),
});

export const UserFormSchema = z.object({
  firstName: z
    .string({ message: "First name is required!" })
    .min(2, { message: "First name must be at least 2 characters!" })
    .max(50),
  lastName: z
    .string({ message: "Last name is required!" })
    .min(2, { message: "Last name must be at least 2 characters!" })
    .max(50),
  username: z
    .string({ message: "Username is required!" })
    .min(2, { message: "Username must be at least 2 characters!" })
    .max(50),
  email: z.string({ message: "Email address is required!" }).email({
    message: "Invalid email address!",
  }),
  password: z
    .string({ message: "Password is required!" })
    .min(8, { message: "Password must be at least 8 characters!" })
    .max(100),
  role: z.enum(["user", "admin"]).default("user"),
});

export const UpdateUserSchema = z.object({
  firstName: z.string().min(2).max(50).optional(),
  lastName: z.string().min(2).max(50).optional(),
  username: z.string().min(2).max(50).optional(),
  email: z.string().email().optional(),
  role: z.enum(["user", "admin"]).optional(),
  banned: z.boolean().optional(),
  imageUrl: z.string().url().nullable().optional(),
});
