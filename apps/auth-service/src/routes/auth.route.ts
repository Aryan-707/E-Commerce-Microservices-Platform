import { Router, Request, Response } from "express";
import { prisma, User } from "@repo/product-db";
import { AuthUser, LoginSchema, RegisterSchema } from "@repo/types";
import { signJwt } from "@repo/types/jwt";
import { shouldBeUser } from "../middleware/authMiddleware.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { producer } from "../utils/kafka.js";

const router: Router = Router();

const COOKIE_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7;

export function toSafeUser(user: User): AuthUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

function setAuthCookie(res: Response, token: string) {
  res.cookie("auth_token", token, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_MS,
  });
}

router.post("/register", async (req: Request, res: Response) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || "Invalid registration data",
      errors: parsed.error.flatten(),
    });
  }

  const { firstName, lastName, username, email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedEmail }, { username }],
    },
  });

  if (existing) {
    return res.status(409).json({
      message:
        existing.email === normalizedEmail
          ? "Email is already registered!"
          : "Username is already taken!",
    });
  }

  const user = await prisma.user.create({
    data: {
      firstName,
      lastName,
      username,
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      role: "user",
    },
  });

  try {
    await producer.send("user.created", {
      value: {
        username: user.username,
        email: user.email,
      },
    });
  } catch (err) {
    console.warn("Failed to emit user.created event:", err);
  }

  const token = signJwt({
    sub: user.id,
    userId: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
  });

  setAuthCookie(res, token);
  return res.status(201).json({ token, user: toSafeUser(user) });
});

router.post("/login", async (req: Request, res: Response) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || "Invalid login credentials",
    });
  }

  const { identifier, password } = parsed.data;
  const normalized = identifier.trim();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalized.toLowerCase() }, { username: normalized }],
    },
  });

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ message: "Invalid email/username or password" });
  }

  if (user.banned) {
    return res.status(403).json({ message: "Account has been banned" });
  }

  const token = signJwt({
    sub: user.id,
    userId: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
  });

  setAuthCookie(res, token);
  return res.status(200).json({ token, user: toSafeUser(user) });
});

router.post("/logout", (_req: Request, res: Response) => {
  res.clearCookie("auth_token", { path: "/" });
  return res.status(200).json({ message: "Logged out" });
});

router.get("/me", shouldBeUser, async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
  });

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.status(200).json({ user: toSafeUser(user) });
});

export default router;
