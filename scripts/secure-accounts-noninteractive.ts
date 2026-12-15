/**
 * Non-interactive account lock-down for CI/agent use.
 * Requires: DATABASE_URL, SUPER_ADMIN_PASSWORD (12+)
 * Optional: DEACTIVATE_DEMO=YES
 */
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const PUBLISHED = 'Password123!';

async function main() {
  const newPassword = process.env.SUPER_ADMIN_PASSWORD?.trim();
  if (!newPassword || newPassword.length < 12 || newPassword === PUBLISHED) {
    throw new Error('Set SUPER_ADMIN_PASSWORD to a new value (12+ chars), not the published demo password.');
  }

  const users = await prisma.user.findMany({ include: { userRoles: { include: { role: true } } } });
  const exposed = [];
  for (const u of users) {
    if (u.passwordHash && (await bcrypt.compare(PUBLISHED, u.passwordHash))) exposed.push(u);
  }

  if (exposed.length === 0) {
    console.log('No account uses a published password. Nothing to do.');
    return;
  }

  const admins = exposed.filter((u) => u.userRoles.some((r) => r.role.code === 'SUPER_ADMIN'));
  const others = exposed.filter((u) => !admins.includes(u) && u.isActive);
  const hash = await bcrypt.hash(newPassword, 10);

  for (const admin of admins) {
    await prisma.user.update({ where: { id: admin.id }, data: { passwordHash: hash, isActive: true } });
    console.log(`Updated Super Admin: ${admin.email}`);
  }

  if (others.length > 0 && process.env.DEACTIVATE_DEMO === 'YES') {
    await prisma.user.updateMany({
      where: { id: { in: others.map((u) => u.id) } },
      data: { isActive: false },
    });
    console.log(`Deactivated ${others.length} demo account(s):`);
    others.forEach((u) => console.log(`  ${u.email}`));
  } else if (others.length > 0) {
    console.log('Demo accounts still on published password (left active):');
    others.forEach((u) => console.log(`  ${u.email}`));
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
