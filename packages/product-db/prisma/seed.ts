import { randomBytes, scryptSync } from "node:crypto";
import { prisma } from "../src/client";

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || "admin@ecommerce.local";
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin@1234";

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      firstName: "Admin",
      lastName: "User",
      username: "admin",
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      role: "admin",
    },
  });

  console.log(`Seeded admin user: ${adminEmail}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
