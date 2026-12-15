import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';

/**
 * Run inside the same serializable transaction as the qualifying change.
 * The enrolment link, certificate, and audit event commit together, and
 * concurrent calls cannot both issue for the same learner and course.
 */
export async function issueCertificateIfEligible(
  tx: Prisma.TransactionClient,
  { userId, courseId }: { userId: string; courseId: string }
) {
  const completedEnrolment = { userId, courseId, isCompleted: true };
  const enrolment = await tx.enrolment.findFirst({
    where: completedEnrolment,
    select: {
      user: { select: { firstName: true, lastName: true, email: true } },
      course: { select: { title: true, cpdPoints: true } },
    },
  });
  if (!enrolment) return { issued: false, certificate: null };

  const passedAttempt = await tx.examAttempt.findFirst({
    where: { userId, status: 'PASSED', isPassed: true, examination: { courseId } },
    select: { id: true },
  });
  if (!passedAttempt) return { issued: false, certificate: null };

  const existing = await tx.certificate.findFirst({
    where: { userId, courseId },
    orderBy: [{ issueDate: 'desc' }, { id: 'asc' }],
    select: { id: true, verificationCode: true, status: true, expiryDate: true },
  });
  if (existing && (existing.status !== 'VALID' || (existing.expiryDate && existing.expiryDate <= new Date()))) {
    // Completing a course again does not replace a revoked or expired award.
    return { issued: false, certificate: null };
  }

  let certificate = existing;
  if (!certificate) {
    const { user, course } = enrolment;
    const learnerName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.email;
    const issueDate = new Date();
    const certificateNumber = `SADI-CERT-${issueDate.getUTCFullYear()}-${uniqueSuffix()}`;
    const verificationCode = `VER-SADI-${uniqueSuffix()}`;
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : 'http://localhost:3000');
    const template = await tx.certificateTemplate.findFirst({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });

    certificate = await tx.certificate.create({
      data: {
        certificateNumber,
        verificationCode,
        userId,
        courseId,
        courseTitle: course.title,
        learnerName,
        issueDate,
        status: 'VALID',
        cpdPoints: course.cpdPoints,
        templateId: template?.id,
        digitalSignature: `SHA256:${createHash('sha256')
          .update(JSON.stringify([certificateNumber, verificationCode, userId, courseId, issueDate.toISOString()]))
          .digest('hex')}`,
        qrVerificationUrl: new URL(`/verify/${verificationCode}`, baseUrl).href,
      },
      select: { id: true, verificationCode: true, status: true, expiryDate: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: userId,
        actorEmail: user.email,
        action: 'CERTIFICATE_GENERATED',
        entityType: 'CERTIFICATE',
        entityId: certificate.id,
        details: `Auto-generated certificate ${certificateNumber} for ${learnerName}`,
      },
    });
  }

  await tx.enrolment.updateMany({
    where: { ...completedEnrolment, certificateId: null },
    data: { certificateId: certificate.id },
  });
  return { issued: !existing, certificate };
}

function uniqueSuffix() {
  return randomUUID().replace(/-/g, '').toUpperCase();
}
