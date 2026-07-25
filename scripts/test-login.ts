import { authenticateUser } from "../src/lib/auth";
import { prisma } from "../src/lib/db";

async function main() {
  const ok = await authenticateUser("man", "Man2123@");
  console.log("valid login:", ok);

  const bad = await authenticateUser("man", "wrong-password");
  console.log("invalid login:", bad);

  const missing = await authenticateUser("nobody", "Man2123@");
  console.log("missing user:", missing);

  if (ok.ok) {
    const user = await prisma.user.findUnique({ where: { username: "man" } });
    console.log("lastLoginAt:", user?.lastLoginAt?.toISOString());
    console.log("failedLoginAttempts:", user?.failedLoginAttempts);
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
