import { prisma } from '@/lib/prisma';
import { hasRole } from '@/lib/rbac';
import type { JWTPayload } from '@/lib/token';

/** Staff may preview any course; everyone else needs an enrolment. */
export async function canAccessCourse(user: JWTPayload, courseId: string): Promise<boolean> {
  if (hasRole(user, ['SUPER_ADMIN', 'PROGRAMME_DIRECTOR', 'LMS_ADMIN', 'PROGRAMME_MANAGER', 'FACILITATOR'])) {
    return true;
  }
  const enrolment = await prisma.enrolment.findFirst({ where: { userId: user.userId, courseId } });
  return Boolean(enrolment);
}
