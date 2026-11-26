import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canManageCourses, canManageFinance } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!canManageCourses(user) && !canManageFinance(user)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const enrolments = await prisma.enrolment.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            country: true,
            jobTitle: true,
          },
        },
        course: {
          select: { id: true, code: true, title: true, priceZar: true },
        },
        cohort: { select: { id: true, code: true, name: true } },
        registration: {
          include: {
            organisation: { select: { id: true, name: true, code: true } },
            invoices: {
              include: {
                payments: true,
                invoiceItems: true,
              },
            },
            payments: true,
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
      take: 200,
    });

    const rows = enrolments.map((e) => {
      const invoices = e.registration?.invoices || [];
      const invoice = invoices[0];
      const payment =
        invoice?.payments?.[0] ||
        e.registration?.payments?.[0] ||
        null;
      const orgName = e.registration?.organisation?.name || null;
      const delegateName = `${e.user.firstName} ${e.user.lastName}`.trim();
      const billedToName = invoice?.billedToName || orgName || delegateName;
      const sponsorshipType = orgName ? 'ORGANISATION' : 'SELF';

      return {
        id: e.id,
        enrolledAt: e.enrolledAt,
        progressPercent: e.progressPercent,
        isCompleted: e.isCompleted,
        delegate: {
          id: e.user.id,
          name: delegateName,
          email: e.user.email,
          country: e.user.country,
          jobTitle: e.user.jobTitle,
        },
        course: e.course,
        cohort: e.cohort,
        organisationName: orgName,
        sponsorshipType,
        billedToName,
        registrationNumber: e.registration?.registrationNumber || null,
        registrationStatus: e.registration?.status || null,
        invoiceNumber: invoice?.invoiceNumber || null,
        invoiceStatus: invoice?.status || null,
        invoiceTotal: invoice?.totalAmount ?? null,
        receiptNumber: payment?.receiptNumber || null,
        paymentMethod: payment?.paymentMethod || null,
        paymentStatus: payment?.status || null,
        paidAmount: payment?.amount ?? invoice?.paidAmount ?? null,
        currency: payment?.currency || invoice?.currency || 'ZAR',
      };
    });

    return NextResponse.json({
      enrolments: rows,
      totals: {
        count: rows.length,
        paidZar: rows.reduce((sum, r) => sum + (Number(r.paidAmount) || 0), 0),
      },
    });
  } catch (error: any) {
    console.error('Admin enrolments error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load enrolments' }, { status: 500 });
  }
}
