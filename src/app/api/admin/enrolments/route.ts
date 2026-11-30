import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canManageCourses, canManageFinance } from '@/lib/rbac';
import { confirmInvoicePayment, PaymentError } from '@/lib/billing';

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

    const pendingInvoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['ISSUED', 'OVERDUE'] },
        registration: { status: 'SUBMITTED' },
      },
      include: {
        registration: {
          include: {
            user: { select: { email: true, firstName: true, lastName: true } },
            course: { select: { code: true, title: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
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
      canConfirmPayments: canManageFinance(user),
      pending: pendingInvoices.map((i) => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        createdAt: i.createdAt,
        dueDate: i.dueDate,
        currency: i.currency,
        totalAmount: i.totalAmount,
        billedToName: i.billedToName,
        delegateName: `${i.registration!.user.firstName} ${i.registration!.user.lastName}`.trim(),
        delegateEmail: i.registration!.user.email,
        course: i.registration!.course,
      })),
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

/** Finance confirms that money for an invoice has arrived; this opens the course. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !canManageFinance(user)) {
    return NextResponse.json({ error: 'Only finance staff can confirm payments' }, { status: 403 });
  }
  try {
    const { invoiceId, reference } = await request.json();
    const ref = String(reference || '').trim();
    if (!invoiceId || ref.length < 3) {
      return NextResponse.json({ error: 'Enter the payment reference from your bank statement.' }, { status: 400 });
    }
    const usedRef = await prisma.payment.findUnique({ where: { transactionRef: ref } });
    if (usedRef) {
      return NextResponse.json({ error: 'That payment reference has already been used.' }, { status: 409 });
    }
    const result = await confirmInvoicePayment({
      invoiceId: String(invoiceId),
      paymentMethod: 'BANK_TRANSFER',
      transactionRef: ref,
      idempotencyKey: `manual-${invoiceId}`,
      actorEmail: user.email,
      actorId: user.userId,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof PaymentError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Confirm payment error:', error);
    return NextResponse.json({ error: 'The payment could not be confirmed. Nothing was changed.' }, { status: 500 });
  }
}
