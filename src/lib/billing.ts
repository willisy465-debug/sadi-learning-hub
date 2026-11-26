import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/auth';
import { sendInvoiceAndReceiptEmail, sendAdminEnrolmentNotice } from '@/lib/mail';

function money(n: number) {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function docNumber(prefix: string) {
  const year = new Date().getFullYear();
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `SADI-${prefix}-${year}-${rand}`;
}

export type PaidEnrolmentBillingInput = {
  user: {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
  };
  course: {
    id: string;
    code: string;
    title: string;
    priceZar?: number | null;
    priceUsd?: number | null;
  };
  cohortId: string;
  enrolmentId?: string | null;
  paymentMethod?: string;
  organisationId?: string | null;
  /** When provided and non-empty, enrolment is treated as organisation-sponsored. */
  organisationName?: string | null;
  country?: string | null;
};

export type PaidEnrolmentBillingResult = {
  registrationId: string;
  registrationNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  receiptNumber: string;
  paymentId: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  sponsorshipType: 'ORGANISATION' | 'SELF';
  billedToName: string;
  organisationName: string | null;
  delegateName: string;
  emailSent: boolean;
  adminNotified: boolean;
};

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
    'ORG-' + name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || `ORG-${Date.now()}`;

  return prisma.organisation.upsert({
    where: { code: orgCode },
    update: { name },
    create: {
      name,
      code: orgCode,
      country: input.country || 'South Africa',
      contactEmail: input.contactEmail,
    },
  });
}

/**
 * Creates registration + paid invoice + receipt/payment, emails the delegate,
 * and notifies admin/super-user of the enrolment.
 *
 * Invoice billed-to party:
 * - Organisation name when organisation-sponsored
 * - Delegate full name when self-sponsored
 */
export async function recordPaidEnrolmentBilling(
  input: PaidEnrolmentBillingInput
): Promise<PaidEnrolmentBillingResult> {
  const subtotal = money(Number(input.course.priceZar) || 0);
  const taxAmount = money(subtotal * 0.15);
  const totalAmount = money(subtotal + taxAmount);
  const currency = 'ZAR';
  const delegateName =
    `${input.user.firstName || ''} ${input.user.lastName || ''}`.trim() || input.user.email;
  const paymentMethod = input.paymentMethod || 'CARD';

  const organisation = await resolveOrganisation({
    organisationId: input.organisationId,
    organisationName: input.organisationName,
    country: input.country,
    contactEmail: input.user.email,
  });

  const isOrgSponsored = Boolean(organisation);
  const sponsorshipType: 'ORGANISATION' | 'SELF' = isOrgSponsored ? 'ORGANISATION' : 'SELF';
  const organisationName = organisation?.name || null;
  // Billed party on invoice/receipt
  const billedToName = isOrgSponsored ? organisation!.name : delegateName;

  const registrationNumber = docNumber('REG');
  const invoiceNumber = docNumber('INV');
  const receiptNumber = docNumber('REC');
  const transactionRef = `TX-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const idempotencyKey = `pay-${input.user.id}-${input.course.id}-${Date.now()}`;

  const sponsorshipNote = isOrgSponsored
    ? `Organisation-sponsored by ${organisationName}; delegate ${delegateName}`
    : `Self-sponsored delegate ${delegateName}`;

  const registration = await prisma.registration.create({
    data: {
      registrationNumber,
      userId: input.user.id,
      courseId: input.course.id,
      cohortId: input.cohortId,
      organisationId: organisation?.id || undefined,
      totalAmount: subtotal,
      currency,
      status: 'CONFIRMED',
      deliveryMethod: 'SELF_PACED_VIDEOS',
      notes: `Paid enrolment via ${paymentMethod}. ${sponsorshipNote}`,
    },
  });

  if (input.enrolmentId && !String(input.enrolmentId).startsWith('enrol-')) {
    try {
      await prisma.enrolment.update({
        where: { id: input.enrolmentId },
        data: { registrationId: registration.id },
      });
    } catch {
      /* enrolment may be ephemeral fallback */
    }
  }

  // Link delegate to organisation when sponsored
  if (organisation) {
    try {
      await prisma.organisationUser.upsert({
        where: {
          organisationId_userId: {
            organisationId: organisation.id,
            userId: input.user.id,
          },
        },
        update: {},
        create: {
          organisationId: organisation.id,
          userId: input.user.id,
          isPrimaryAdmin: false,
        },
      });
    } catch {
      /* ignore link failures */
    }
  }

  const invoice = await prisma.invoice.create({
    data: {
      invoiceNumber,
      registrationId: registration.id,
      organisationId: organisation?.id || undefined,
      billedToName,
      billedToEmail: input.user.email,
      currency,
      subtotal,
      taxAmount,
      discountAmount: 0,
      totalAmount,
      paidAmount: totalAmount,
      balanceDue: 0,
      dueDate: new Date(),
      status: 'PAID',
      invoiceItems: {
        create: [
          {
            description: [
              `${input.course.code} — ${input.course.title}`,
              `Enrolled delegate: ${delegateName}`,
              isOrgSponsored
                ? `Sponsored by: ${organisationName}`
                : `Sponsorship: Self-sponsored (${delegateName})`,
            ].join(' · '),
            quantity: 1,
            unitPrice: subtotal,
            totalPrice: subtotal,
          },
        ],
      },
    },
    include: { invoiceItems: true },
  });

  const payment = await prisma.payment.create({
    data: {
      receiptNumber,
      invoiceId: invoice.id,
      registrationId: registration.id,
      paymentMethod,
      transactionRef,
      currency,
      amount: totalAmount,
      status: 'COMPLETED',
      payerEmail: input.user.email,
      idempotencyKey,
    },
  });

  const issuedAt = new Date();
  const mailResult = await sendInvoiceAndReceiptEmail({
    email: input.user.email,
    delegateName,
    billedToName,
    sponsorshipType,
    organisationName,
    courseCode: input.course.code,
    courseTitle: input.course.title,
    invoiceNumber,
    receiptNumber,
    registrationNumber,
    paymentMethod,
    transactionRef,
    currency,
    subtotal,
    taxAmount,
    totalAmount,
    issuedAt,
  });

  const adminResult = await sendAdminEnrolmentNotice({
    delegateName,
    delegateEmail: input.user.email,
    billedToName,
    sponsorshipType,
    organisationName,
    courseCode: input.course.code,
    courseTitle: input.course.title,
    invoiceNumber,
    receiptNumber,
    registrationNumber,
    paymentMethod,
    currency,
    totalAmount,
    issuedAt,
  });

  await logAuditEvent(
    input.user.email,
    'PAID_ENROLMENT_BILLING',
    'INVOICE',
    `Enrolment billed (${sponsorshipType}): course ${input.course.code}; billed to ${billedToName}; delegate ${delegateName}; Invoice ${invoiceNumber}; Receipt ${receiptNumber}`,
    input.user.id,
    invoice.id
  );

  await logAuditEvent(
    'SYSTEM_ADMIN_NOTIFY',
    'ENROLMENT_RECORDED',
    'ENROLMENT',
    `Admin record: ${delegateName} (${input.user.email}) enrolled in ${input.course.code}; ${sponsorshipNote}; paid ${currency} ${totalAmount.toFixed(2)}; receipt ${receiptNumber}`,
    input.user.id,
    input.enrolmentId || registration.id
  );

  return {
    registrationId: registration.id,
    registrationNumber,
    invoiceId: invoice.id,
    invoiceNumber,
    receiptNumber,
    paymentId: payment.id,
    subtotal,
    taxAmount,
    totalAmount,
    currency,
    sponsorshipType,
    billedToName,
    organisationName,
    delegateName,
    emailSent: mailResult.success,
    adminNotified: adminResult.success,
  };
}
