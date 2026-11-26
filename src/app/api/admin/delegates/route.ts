import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canManageCourses } from '@/lib/rbac';
import { generateDelegatePassword, sendDelegateWelcomeEmail } from '@/lib/mail';
import { hashPassword, logAuditEvent } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!canManageCourses(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const delegates = await prisma.user.findMany({
      where: {
        userRoles: { some: { role: { code: 'LEARNER' } } },
      },
      include: {
        organisationUsers: { include: { organisation: true } },
        enrolments: { include: { course: { select: { code: true, title: true } } } },
        userRoles: { include: { role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      delegates: delegates.map((d) => ({
        id: d.id,
        email: d.email,
        firstName: d.firstName,
        lastName: d.lastName,
        country: d.country,
        mobileNumber: d.mobileNumber,
        jobTitle: d.jobTitle,
        department: d.department,
        isActive: d.isActive,
        createdAt: d.createdAt,
        organisations: d.organisationUsers.map((ou) => ou.organisation.name),
        enrolments: d.enrolments.map((e) => ({
          courseCode: e.course.code,
          courseTitle: e.course.title,
          progressPercent: e.progressPercent,
        })),
      })),
    });
  } catch (error: any) {
    console.error('Delegates list error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load delegates' }, { status: 500 });
  }
}

/** Resend a new temporary password to a delegate. */
export async function POST(request: Request) {
  try {
    const admin = await getCurrentUser();
    if (!admin || !canManageCourses(admin)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { userId } = await request.json();
    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const delegate = await prisma.user.findUnique({ where: { id: userId } });
    if (!delegate) {
      return NextResponse.json({ error: 'Delegate not found' }, { status: 404 });
    }

    const plainPassword = generateDelegatePassword();
    const passwordHash = await hashPassword(plainPassword);
    await prisma.user.update({
      where: { id: delegate.id },
      data: { passwordHash },
    });

    const mailResult = await sendDelegateWelcomeEmail({
      email: delegate.email,
      firstName: delegate.firstName,
      lastName: delegate.lastName,
      password: plainPassword,
    });

    await logAuditEvent(
      admin.email,
      'PASSWORD_RESET_EMAIL',
      'USER',
      `Resent login password to ${delegate.email}; email ${mailResult.success ? 'sent' : 'failed'}`,
      delegate.id
    );

    return NextResponse.json({
      success: true,
      emailSent: mailResult.success,
      message: mailResult.success
        ? `New password emailed to ${delegate.email}`
        : `Password reset saved but email could not be delivered (${mailResult.error || 'no provider'})`,
    });
  } catch (error: any) {
    console.error('Resend password error:', error);
    return NextResponse.json({ error: error.message || 'Failed to resend password' }, { status: 500 });
  }
}
