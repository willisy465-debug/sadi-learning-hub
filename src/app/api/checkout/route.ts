import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, hashPassword, verifyPassword, setAuthCookie, logAuditEvent } from '@/lib/auth';
import { generateDelegatePassword, sendDelegateWelcomeEmail } from '@/lib/mail';
import { createPendingOrder } from '@/lib/billing';
import { isRetiredPassword } from '@/lib/retired-passwords';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      courseId,
      certificationSlug,
      email,
      firstName,
      lastName,
      password,
      country,
      organisationName,
    } = body;

    if (!courseId && !certificationSlug) {
      return NextResponse.json({ error: 'Course ID or certification is required' }, { status: 400 });
    }

    // 1. Fetch Course details (or materialise certification programme)
    let course;
    if (certificationSlug) {
      try {
        const { ensureCertificationCourse } = await import('@/lib/ensure-certification-course');
        course = await ensureCertificationCourse(certificationSlug);
      } catch (e) {
        console.warn('Certification ensure failed:', e);
        course = null;
      }
    }

    if (!course && courseId) {
      try {
        course = await prisma.course.findUnique({ where: { id: courseId } });
      } catch (e) {
        console.warn('Prisma lookup failed, finding by code or fallback:', e);
      }
    }

    if (!course && courseId) {
      try {
        course = await prisma.course.findFirst({
          where: { OR: [{ id: courseId }, { code: courseId }, { slug: courseId }] },
        });
      } catch (e) {
        course = null;
      }
    }

    if (!course) {
      return NextResponse.json({ error: 'Course not found in online catalogue' }, { status: 404 });
    }

    const publishedZar = Number(course.priceZar) || 0;
    const publishedUsd = Number(course.priceUsd) || 0;
    if (publishedZar <= 0 && publishedUsd <= 0) {
      return NextResponse.json(
        { error: 'Tuition for this programme has not been set yet. Please contact SADI or try again after pricing is published.' },
        { status: 400 }
      );
    }

    // 2. Identify the delegate: signed in, returning (password required) or new
    const currentUser = await getCurrentUser();
    let targetUser: any = null;
    let needsSession = false;

    if (currentUser) {
      targetUser = await prisma.user.findUnique({ where: { id: currentUser.userId } });
      if (!targetUser || !targetUser.isActive) {
        return NextResponse.json({ error: 'Please sign in again to continue.' }, { status: 401 });
      }
    } else {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail.includes('@')) {
        return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
      }

      targetUser = await prisma.user.findUnique({
        where: { email: cleanEmail },
        include: { userRoles: { include: { role: true } } },
      });

      if (targetUser) {
        // An email address alone must never sign anyone in to an existing account.
        const valid =
          targetUser.isActive &&
          typeof password === 'string' &&
          password.length > 0 &&
          !isRetiredPassword(password) &&
          (await verifyPassword(password, targetUser.passwordHash || ''));
        if (!valid) {
          return NextResponse.json(
            { error: 'An account with this email already exists. Enter its password to continue.' },
            { status: 401 }
          );
        }
      } else {
        const userPassword = generateDelegatePassword();
        const role = await prisma.role.upsert({
          where: { code: 'LEARNER' },
          update: {},
          create: { code: 'LEARNER', name: 'Learner', description: 'Online learner' },
        });
        targetUser = await prisma.user.create({
          data: {
            email: cleanEmail,
            passwordHash: await hashPassword(userPassword),
            firstName: firstName?.trim() || cleanEmail.split('@')[0],
            lastName: lastName?.trim() || 'Delegate',
            country: country || 'South Africa',
            isActive: true,
            userRoles: { create: { roleId: role.id } },
          },
          include: { userRoles: { include: { role: true } } },
        });
        const mailResult = await sendDelegateWelcomeEmail({
          email: cleanEmail,
          firstName: targetUser.firstName,
          lastName: targetUser.lastName,
          password: userPassword,
        });
        await logAuditEvent(
          cleanEmail,
          'USER_REGISTER',
          'USER',
          `Checkout created delegate account; welcome email ${mailResult.success ? 'sent' : 'failed'}`,
          targetUser.id
        );
      }
      needsSession = true;
    }

    // 3. Sign in only after the identity checks above
    if (needsSession) {
      const roles = (targetUser.userRoles || []).map((ur: any) => ur?.role?.code).filter(Boolean);
      await setAuthCookie({
        userId: targetUser.id,
        email: targetUser.email,
        firstName: targetUser.firstName,
        lastName: targetUser.lastName,
        roles: roles.length > 0 ? roles : ['LEARNER'],
      });
    }

    // 4. Already enrolled: nothing to buy
    const enrolment = await prisma.enrolment.findFirst({
      where: { userId: targetUser.id, courseId: course.id },
    });
    if (enrolment) {
      return NextResponse.json({
        success: true,
        status: 'ENROLLED',
        redirectUrl: `/learner/courses/${course.id}/learn`,
      });
    }

    // 5. Record the order. Access opens only when payment is confirmed.
    const order = await createPendingOrder({
      user: targetUser,
      course,
      organisationName: organisationName || null,
      country: country || targetUser.country || 'South Africa',
    });

    return NextResponse.json({
      success: true,
      status: 'PENDING_PAYMENT',
      email: targetUser.email,
      invoiceNumber: order.invoiceNumber,
      currency: order.currency,
      totalAmount: order.totalAmount,
      emailSent: order.emailSent,
      alreadyOpen: order.alreadyOpen,
    });
  } catch (error) {
    console.error('Checkout error:', error);
    return NextResponse.json(
      { error: 'Your order could not be placed. Please try again or contact info@saditraining.com.' },
      { status: 500 }
    );
  }
}
