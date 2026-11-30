import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { prisma } from '@/lib/prisma';
import { confirmInvoicePayment, PaymentError } from '@/lib/billing';

export const dynamic = 'force-dynamic';

function secretMatches(provided: string | null | undefined, expected: string) {
  const a = Buffer.from(provided || '');
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  // Fails closed: without a configured secret nobody can mark invoices as paid.
  const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: 'Payment webhook is not configured' }, { status: 503 });
  }
  const provided =
    request.headers.get('x-webhook-secret') ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!secretMatches(provided, webhookSecret)) {
    return NextResponse.json({ error: 'Unauthorized webhook' }, { status: 401 });
  }

  try {
    const { invoiceNumber, gatewayTransactionId, idempotencyKey, amount, currency, status } = await request.json();
    if (!invoiceNumber || !idempotencyKey || !gatewayTransactionId) {
      return NextResponse.json({ error: 'Missing invoice, transaction or idempotency key' }, { status: 400 });
    }
    if (status !== 'COMPLETED') {
      return NextResponse.json({ message: 'Ignored: payment not completed' });
    }

    const duplicate = await prisma.payment.findUnique({ where: { idempotencyKey } });
    if (duplicate) return NextResponse.json({ message: 'Duplicate event ignored' });

    const invoice = await prisma.invoice.findUnique({ where: { invoiceNumber } });
    if (!invoice) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    if (currency !== invoice.currency || !(Number(amount) >= invoice.totalAmount)) {
      return NextResponse.json({ error: 'Amount or currency does not cover this invoice' }, { status: 400 });
    }

    const result = await confirmInvoicePayment({
      invoiceId: invoice.id,
      paymentMethod: 'GATEWAY',
      transactionRef: String(gatewayTransactionId),
      idempotencyKey: String(idempotencyKey),
      actorEmail: 'SYSTEM_PAYMENT_WEBHOOK',
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof PaymentError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Payment webhook error:', error);
    return NextResponse.json({ error: 'Failed to process payment webhook' }, { status: 500 });
  }
}
