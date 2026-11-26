import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, logAuditEvent } from '@/lib/auth';
import { recordPaidEnrolmentBilling } from '@/lib/billing';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Please log in to enrol' }, { status: 401 });

    const formData = await request.formData();
    const courseId = formData.get('courseId') as string;
    const cohortId = formData.get('cohortId') as string;
    const paymentMethod = String(formData.get('paymentMethod') || 'CARD');
    const organisationName = String(formData.get('organisationName') || '').trim() || null;

    if (!courseId) return NextResponse.json({ error: 'Course ID required' }, { status: 400 });

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) return NextResponse.json({ error: 'Course not found' }, { status: 404 });

    const selectedCohortId =
      cohortId || (await prisma.cohort.findFirst({ where: { courseId } }))?.id;

    if (!selectedCohortId) {
      return NextResponse.json({ error: 'No active cohort found' }, { status: 400 });
    }

    const existing = await prisma.enrolment.findFirst({
      where: { userId: user.userId, courseId },
    });

    if (existing) {
      return NextResponse.redirect(new URL('/learner/dashboard', request.url));
    }

    const enrolment = await prisma.enrolment.create({
      data: {
        userId: user.userId,
        courseId,
        cohortId: selectedCohortId,
      },
    });

    const dbUser = await prisma.user.findUnique({ where: { id: user.userId } });
    if (!dbUser) {
      return NextResponse.json({ error: 'User record not found' }, { status: 404 });
    }

    const billing = await recordPaidEnrolmentBilling({
      user: dbUser,
      course,
      cohortId: selectedCohortId,
      enrolmentId: enrolment.id,
      paymentMethod,
      organisationId: user.organisationId || null,
      organisationName,
      country: dbUser.country,
    });

    await logAuditEvent(
      user.email,
      'COURSE_ENROLMENT',
      'ENROLMENT',
      `Enrolled in ${course.code} · Invoice ${billing.invoiceNumber} · Receipt ${billing.receiptNumber}`,
      user.userId,
      enrolment.id
    );

    return NextResponse.redirect(new URL('/learner/dashboard', request.url));
  } catch (error) {
    console.error('Enrolment error:', error);
    return NextResponse.json({ error: 'Failed to complete enrolment' }, { status: 500 });
  }
}
