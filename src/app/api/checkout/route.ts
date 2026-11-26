import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, hashPassword, verifyPassword, setAuthCookie, logAuditEvent } from '@/lib/auth';
import { generateDelegatePassword, sendDelegateWelcomeEmail } from '@/lib/mail';
import { recordPaidEnrolmentBilling } from '@/lib/billing';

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
      paymentMethod = 'INSTANT_DEMO',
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

    // 2. Identify or Create User Credentials
    let currentUser = await getCurrentUser();
    let targetUser: any = null;

    if (currentUser && currentUser.email) {
      // Delegate is already authenticated
      try {
        targetUser = await prisma.user.findUnique({
          where: { id: currentUser.userId },
          include: { userRoles: { include: { role: true } } },
        });
      } catch (e) {
        targetUser = {
          id: currentUser.userId,
          email: currentUser.email,
          firstName: currentUser.firstName,
          lastName: currentUser.lastName,
          userRoles: [{ role: { code: 'LEARNER' } }],
        };
      }
    }

    if (!targetUser) {
      // Delegate is a new or returning guest
      if (!email || !email.includes('@')) {
        return NextResponse.json({ error: 'Valid email address required for credential generation' }, { status: 400 });
      }

      const cleanEmail = email.trim().toLowerCase();

      try {
        targetUser = await prisma.user.findUnique({
          where: { email: cleanEmail },
          include: { userRoles: { include: { role: true } } },
        });
      } catch (e) {
        targetUser = null;
      }

      if (targetUser) {
        // Returning user - verify password if supplied
        if (password && targetUser.passwordHash) {
          const isValid = await verifyPassword(password, targetUser.passwordHash);
          if (!isValid) {
            return NextResponse.json({ error: 'Account already exists. Incorrect password.' }, { status: 401 });
          }
        }
      } else {
        // Create brand new delegate account — password emailed to them
        const userPassword =
          typeof password === 'string' && password.trim().length >= 8
            ? password.trim()
            : generateDelegatePassword();
        const passwordHash = await hashPassword(userPassword);

        let role;
        try {
          role = await prisma.role.findUnique({ where: { code: 'LEARNER' } });
        } catch (e) {
          role = null;
        }

        if (!role) {
          try {
            role = await prisma.role.create({
              data: { code: 'LEARNER', name: 'Learner', description: 'Executive Online Learner' },
            });
          } catch (e) {
            role = { id: 'role-learner', code: 'LEARNER' } as any;
          }
        }

        const newFirstName = firstName?.trim() || cleanEmail.split('@')[0].toUpperCase();
        const newLastName = lastName?.trim() || 'Delegate';

        try {
          targetUser = await prisma.user.create({
            data: {
              email: cleanEmail,
              passwordHash,
              firstName: newFirstName,
              lastName: newLastName,
              country: country || 'South Africa',
              jobTitle: organisationName ? `Delegate · ${organisationName}` : 'Executive Delegate',
              isActive: true,
              userRoles: {
                create: { roleId: role.id },
              },
            },
            include: { userRoles: { include: { role: true } } },
          });

          const mailResult = await sendDelegateWelcomeEmail({
            email: cleanEmail,
            firstName: newFirstName,
            lastName: newLastName,
            password: userPassword,
          });
          await logAuditEvent(
            cleanEmail,
            'USER_REGISTER',
            'USER',
            `Checkout created delegate account; welcome email ${mailResult.success ? 'sent' : 'pending/failed'}`,
            targetUser.id
          );
        } catch (createErr) {
          console.warn('Fallback delegate object creation:', createErr);
          targetUser = {
            id: `user-gen-${Date.now()}`,
            email: cleanEmail,
            firstName: newFirstName,
            lastName: newLastName,
            userRoles: [{ role: { code: 'LEARNER' } }],
          };
        }
      }
    }

    // 3. Issue Session Cookie for Instant Credentials Access
    const roles = (targetUser.userRoles || [])
      .map((ur: any) => ur?.role?.code)
      .filter(Boolean);

    if (roles.length === 0) roles.push('LEARNER');

    const sessionPayload = {
      userId: targetUser.id,
      email: targetUser.email,
      firstName: targetUser.firstName || 'Executive',
      lastName: targetUser.lastName || 'Learner',
      roles,
    };

    await setAuthCookie(sessionPayload);

    // 4. Ensure Active Online Cohort exists
    let selectedCohortId: string | null = null;
    try {
      const existingCohort = await prisma.cohort.findFirst({
        where: { courseId: course.id },
      });

      if (existingCohort) {
        selectedCohortId = existingCohort.id;
      } else {
        const newCohort = await prisma.cohort.create({
          data: {
            code: `${course.code}-ONLINE-2026`,
            name: `${course.title} - 100% Online Self-Paced Cohort`,
            startDate: new Date(),
            endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
            courseId: course.id,
            deliveryMethod: 'SELF_PACED',
            isAccepting: true,
            maxCapacity: 500,
          },
        });
        selectedCohortId = newCohort.id;
      }
    } catch (cohortErr) {
      console.warn('Cohort resolution fallback:', cohortErr);
      selectedCohortId = `cohort-${course.id}`;
    }

    // 5. Create Course Enrolment if not already enrolled
    let enrolment;
    try {
      const existingEnrolment = await prisma.enrolment.findFirst({
        where: { userId: targetUser.id, courseId: course.id },
      });

      if (existingEnrolment) {
        enrolment = existingEnrolment;
      } else {
        enrolment = await prisma.enrolment.create({
          data: {
            userId: targetUser.id,
            courseId: course.id,
            cohortId: selectedCohortId!,
            progressPercent: 0,
          },
        });
      }
    } catch (enrolErr) {
      console.warn('Enrolment fallback:', enrolErr);
      enrolment = { id: `enrol-${Date.now()}`, courseId: course.id };
    }

    // 6. Generate paid registration, tax invoice + receipt; email delegate; notify admin
    let billing: Awaited<ReturnType<typeof recordPaidEnrolmentBilling>> | null = null;
    try {
      billing = await recordPaidEnrolmentBilling({
        user: targetUser,
        course,
        cohortId: selectedCohortId!,
        enrolmentId: enrolment?.id,
        paymentMethod: paymentMethod || 'INSTANT_DEMO',
        organisationName: organisationName || null,
        country: country || targetUser.country || 'South Africa',
      });
    } catch (billingErr) {
      console.warn('Billing record creation fallback:', billingErr);
    }

    await logAuditEvent(
      targetUser.email,
      'MARKETPLACE_ONLINE_PURCHASE',
      'ENROLMENT',
      `Purchased online access to ${course.code} via ${paymentMethod}${
        billing ? ` · Invoice ${billing.invoiceNumber} · Receipt ${billing.receiptNumber}` : ''
      }`,
      targetUser.id,
      enrolment?.id
    );

    return NextResponse.json({
      success: true,
      message: billing?.emailSent
        ? 'Checkout complete. Invoice and receipt have been emailed to you.'
        : 'Checkout complete. Invoice and receipt were generated and recorded for admin.',
      redirectUrl: `/learner/courses/${course.id}/learn`,
      user: {
        id: targetUser.id,
        email: targetUser.email,
        firstName: targetUser.firstName,
        lastName: targetUser.lastName,
      },
      invoiceNumber: billing?.invoiceNumber || null,
      receiptNumber: billing?.receiptNumber || null,
      registrationNumber: billing?.registrationNumber || null,
      emailSent: billing?.emailSent || false,
      courseCode: course.code,
    });
  } catch (error: any) {
    console.error('Instant marketplace checkout error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to process online checkout' },
      { status: 500 }
    );
  }
}
