/**
 * Replaces the published demo passwords. Asks for a new password for the Super Admin
 * and deactivates the other demo accounts that still use a published password.
 *
 *   npm run accounts:secure
 */
import readline from 'readline';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const PUBLISHED = 'Password123!';

function ask(question: string, hidden = false): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
    if (hidden) {
      // Hide typed characters after the prompt has been printed.
      (rl as any)._writeToOutput = () => {};
    }
  });
}

async function main() {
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

  for (const admin of admins) {
    const first = await ask(`New password for ${admin.email} (12+ characters): `, true);
    const second = await ask('Type it again: ', true);
    if (first.length < 12 || first !== second || first === PUBLISHED) {
      console.log('Passwords did not match or were too short. No changes made to this account.');
      continue;
    }
    await prisma.user.update({ where: { id: admin.id }, data: { passwordHash: await bcrypt.hash(first, 10) } });
    console.log(`Updated ${admin.email}.`);
  }

  if (others.length > 0) {
    console.log('\nThese demo accounts still use the published password:');
    others.forEach((u) => console.log(`  ${u.email}`));
    const yes = await ask('Deactivate them? Their records are kept. Type YES to confirm: ');
    if (yes.trim() === 'YES') {
      await prisma.user.updateMany({ where: { id: { in: others.map((u) => u.id) } }, data: { isActive: false } });
      console.log(`Deactivated ${others.length} account(s).`);
    } else {
      console.log('Left unchanged.');
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
