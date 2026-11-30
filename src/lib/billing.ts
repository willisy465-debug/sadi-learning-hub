import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/auth';
import { sendInvoiceAndReceiptEmail, sendAdminEnrolmentNotice, sendPendingInvoiceEmail } from '@/lib/mail';

function money(n: number) {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function docNumber(prefix: string) {
  const year = new Date().getFullYear();
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `SADI-${prefix}-${year}-${rand}`;
}

async function resolveOrganisation(input: {
  organisationId?: string | null;
  organisationName?: string | null;
  country?: string | null;
  contactEmail: string;
}) {
  if (input.organisationId) {
    const existing = await prisma.organisation.findUnique({ where: { id: input.organisationId } });
    if (existing) return existing;
  }

  const name = String(input.organisationName || '').trim();
  if (!name) return null;

  const orgCode =
    'ORG-' + (name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || Date.now());

  return prisma.organisation.upsert({
    where: { code: orgCode },
    update: {},
    create: {
      name,
      code: orgCode,
      country: input.country || 'South Africa',
      contactEmail: input.contactEmail,
    },
  });
}

const VAT_RATE = 0.15;
const PAYMENT_TERMS_DAYS = 7;

/**
 * Records an order awaiting payment: registration + unpaid invoice.
 * Grants no course access. Access is granted by confirmInvoicePayment().
 */
export async function createPendingOrder(input: {
  user: { id: string; email: string; firstName?: string | null; lastName?: string | null };
  course: { id: string; code: string; title: string; priceZar?: number | null; priceUsd?: number | null };
  organisationName?: string | null;
  country?: string | null;
}) {
  const { user, course } = input;

  // Ordering twice returns the invoice that is already open.
  const open = await prisma.invoice.findFirst({
    where: {
      status: { in: ['ISSUED', 'OVERDUE'] },
      registration: { userId: user.id, courseId: course.id, status: 'SUBMITTED' },
    },
    include: { registration: true },
    orderBy: { createdAt: 'desc' },
  });
  if (open?.registration) {
    return {
      invoiceNumber: open.invoiceNumber,
      registrationNumber: open.registration.registrationNumber,
      currency: open.currency,
      totalAmount: open.totalAmount,
      emailSent: false,
      alreadyOpen: true,
    };
  }

  const zar = Number(course.priceZar) || 0;
  const currency = zar > 0 ? 'ZAR' : 'USD';
  const subtotal = money(zar > 0 ? zar : Number(course.priceUsd) || 0);
  const taxAmount = money(subtotal * VAT_RATE);
  const totalAmount = money(subtotal + taxAmount);
  const delegateName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
  const organisation = await resolveOrganisation({
    organisationName: input.organisationName,
    country: input.country,
    contactEmail: user.email,
  });
  const billedToName = organisation?.name || delegateName;
  const dueDate = new Date(Date.now() + PAYMENT_TERMS_DAYS * 24 * 60 * 60 * 1000);

  const registration = await prisma.registration.create({
    data: {
      registrationNumber: docNumber('REG'),
      userId: user.id,
      courseId: course.id,
      organisationId: organisation?.id || undefined,
      totalAmount: subtotal,
      currency,
      status: 'SUBMITTED',
      deliveryMethod: 'SELF_PACED_VIDEOS',
      notes: `Awaiting payment. ${organisation ? `Sponsored by ${organisation.name}` : 'Self-sponsored'}; delegate ${delegateName}`,
      invoices: {
        create: {
          invoiceNumber: docNumber('INV'),
          organisationId: organisation?.id || undefined,
          billedToName,
          billedToEmail: user.email,
          currency,
          subtotal,
          taxAmount,
          totalAmount,
          paidAmount: 0,
          balanceDue: totalAmount,
          dueDate,
          status: 'ISSUED',
          invoiceItems: {
            create: [
              {
                description: `${course.code} — ${course.title} · Delegate: ${delegateName}`,
                quantity: 1,
                unitPrice: subtotal,
                totalPrice: subtotal,
              },
            ],
          },
        },
      },
    },
    include: { invoices: true },
  });
  const invoice = registration.invoices[0];

  const mail = await sendPendingInvoiceEmail({
    email: user.email,
    delegateName,
    billedToName,
    courseCode: course.code,
    courseTitle: course.title,
    invoiceNumber: invoice.invoiceNumber,
    currency,
    subtotal,
    taxAmount,
    totalAmount,
    dueDate,
  });

  await logAuditEvent(
    user.email,
    'ORDER_PLACED',
    'INVOICE',
    `Order for ${course.code} awaiting payment; invoice ${invoice.invoiceNumber}; ${currency} ${totalAmount.toFixed(2)}`,
    user.id,
    invoice.id
  );

  return {
    invoiceNumber: invoice.invoiceNumber,
    registrationNumber: registration.registrationNumber,
    currency,
    totalAmount,
    emailSent: mail.success,
    alreadyOpen: false,
  };
}

export class PaymentError extends Error {}

/**
 * The only path that grants access to a purchased course: records the payment,
 * marks the invoice paid and enrols the delegate, all in one transaction.
 */
export async function confirmInvoicePayment(input: {
  invoiceId: string;
  paymentMethod: string;
  transactionRef: string;
  idempotencyKey: string;
  actorEmail: string;
  actorId?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: input.invoiceId },
      include: {
        registration: { include: { user: true, course: true, organisation: true } },
      },
    });
    if (!invoice?.registration) throw new PaymentError('Invoice not found or not linked to a course order');
    const { registration } = invoice;

    // Claim the invoice first so two confirmations cannot both succeed.
    const claimed = await tx.invoice.updateMany({
      where: { id: invoice.id, status: { in: ['ISSUED', 'OVERDUE'] } },
      data: { status: 'PAID', paidAmount: invoice.totalAmount, balanceDue: 0 },
    });
    if (claimed.count !== 1) throw new PaymentError('This invoice is already paid or cancelled');

    const payment = await tx.payment.create({
      data: {
        receiptNumber: docNumber('REC'),
        invoiceId: invoice.id,
        registrationId: registration.id,
        paymentMethod: input.paymentMethod,
        transactionRef: input.transactionRef,
        currency: invoice.currency,
        amount: invoice.totalAmount,
        status: 'COMPLETED',
        payerEmail: invoice.billedToEmail,
        idempotencyKey: input.idempotencyKey,
      },
    });

    const { course, user } = registration;
    const cohort =
      (registration.cohortId ? await tx.cohort.findUnique({ where: { id: registration.cohortId } }) : null) ||
      (await tx.cohort.findFirst({ where: { courseId: course.id } })) ||
      (await tx.cohort.create({
        data: {
          code: `${course.code}-ONLINE-${new Date().getFullYear()}`,
          name: `${course.title} - Online Self-Paced`,
          startDate: new Date(),
          endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          courseId: course.id,
          deliveryMethod: 'SELF_PACED',
          isAccepting: true,
          maxCapacity: 500,
        },
      }));

    await tx.registration.update({
      where: { id: registration.id },
      data: { status: 'CONFIRMED', cohortId: cohort.id },
    });

    const existing = await tx.enrolment.findFirst({ where: { userId: user.id, courseId: course.id } });
    const enrolment = existing
      ? await tx.enrolment.update({ where: { id: existing.id }, data: { registrationId: registration.id } })
      : await tx.enrolment.create({
          data: { userId: user.id, courseId: course.id, cohortId: cohort.id, registrationId: registration.id },
        });

    if (registration.organisationId) {
      await tx.organisationUser.upsert({
        where: { organisationId_userId: { organisationId: registration.organisationId, userId: user.id } },
        update: {},
        create: { organisationId: registration.organisationId, userId: user.id, isPrimaryAdmin: false },
      });
    }

    return { invoice, registration, payment, enrolment };
  });

  const { invoice, registration, payment, enrolment } = result;
  const { user, course, organisation } = registration;
  const delegateName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
  const shared = {
    delegateName,
    billedToName: invoice.billedToName,
    sponsorshipType: (organisation ? 'ORGANISATION' : 'SELF') as 'ORGANISATION' | 'SELF',
    organisationName: organisation?.name || null,
    courseCode: course.code,
    courseTitle: course.title,
    invoiceNumber: invoice.invoiceNumber,
    receiptNumber: payment.receiptNumber,
    registrationNumber: registration.registrationNumber,
    paymentMethod: payment.paymentMethod,
    currency: invoice.currency,
    totalAmount: invoice.totalAmount,
    issuedAt: payment.createdAt,
  };

  // The payment is already recorded; a mail failure must not undo it.
  let emailSent = false;
  try {
    const mail = await sendInvoiceAndReceiptEmail({
      ...shared,
      email: user.email,
      transactionRef: payment.transactionRef,
      subtotal: invoice.subtotal,
      taxAmount: invoice.taxAmount,
    });
    emailSent = mail.success;
    await sendAdminEnrolmentNotice({ ...shared, delegateEmail: user.email });
  } catch (mailErr) {
    console.error('Payment confirmed but email failed:', mailErr);
  }

  await logAuditEvent(
    input.actorEmail,
    'PAYMENT_CONFIRMED',
    'INVOICE',
    `${invoice.currency} ${invoice.totalAmount.toFixed(2)} confirmed for ${invoice.invoiceNumber}; receipt ${payment.receiptNumber}; ${user.email} enrolled in ${course.code}`,
    input.actorId,
    invoice.id
  );

  return { receiptNumber: payment.receiptNumber, enrolmentId: enrolment.id, emailSent };
}
