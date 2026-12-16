// Usage: pnpm user:role someone@example.com ADMIN
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Role } from "../src/generated/prisma/client";

const [email, roleArg] = process.argv.slice(2);
const role = roleArg?.toUpperCase();

if (!email || !role || !(Object.values(Role) as string[]).includes(role)) {
  console.error("Usage: pnpm user:role <email> <STUDENT|INSTRUCTOR|ADMIN>");
  process.exit(1);
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

try {
  const { count } = await db.user.updateMany({
    where: { email: email.toLowerCase() },
    data: { role: role as Role },
  });
  if (count === 0) {
    console.error(
      `No user found with email ${email}. They need to sign up first.`,
    );
    process.exitCode = 1;
  } else {
    console.log(`${email} is now ${role}`);
  }
} finally {
  await db.$disconnect();
}
