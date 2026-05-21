import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error("请设置 ADMIN_EMAIL 和 ADMIN_PASSWORD 环境变量");
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`管理员账号已存在：${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: { email, passwordHash, isAdmin: true },
  });

  console.log(`管理员账号创建成功：${email}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
