import { Router, Request, Response } from "express";
import { prisma } from "@repo/product-db";
import { UpdateUserSchema, UserFormSchema } from "@repo/types";
import { producer } from "../utils/kafka.js";
import { hashPassword } from "../utils/password.js";
import { toSafeUser } from "./auth.route.js";

const router: Router = Router();

router.get("/", async (_req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
  });
  const data = users.map(toSafeUser);
  res.status(200).json({ data, totalCount: data.length });
});

router.get("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  res.status(200).json(toSafeUser(user));
});

router.post("/", async (req: Request, res: Response) => {
  const parsed = UserFormSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || "Invalid user payload",
      errors: parsed.error.flatten(),
    });
  }

  const { firstName, lastName, username, email, password, role } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedEmail }, { username }],
    },
  });

  if (existing) {
    return res.status(409).json({ message: "Email or username already exists" });
  }

  const user = await prisma.user.create({
    data: {
      firstName,
      lastName,
      username,
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      role,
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

  res.status(201).json(toSafeUser(user));
});

router.put("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  const parsed = UpdateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || "Invalid update payload",
    });
  }

  const updateData = {
    ...parsed.data,
    ...(parsed.data.email ? { email: parsed.data.email.toLowerCase() } : {}),
  };

  const user = await prisma.user.update({
    where: { id },
    data: updateData,
  });

  res.status(200).json(toSafeUser(user));
});

router.delete("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  const user = await prisma.user.delete({ where: { id } });
  res.status(200).json(toSafeUser(user));
});

export default router;
