/**
 * Outbound email for SADI LMS.
 * Prefers Resend (RESEND_API_KEY). Falls back to SMTP if configured.
 */

export type SendMailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type SendMailResult = {
  success: boolean;
  provider?: 'resend' | 'smtp' | 'log';
  id?: string;
  error?: string;
};

function fromAddress() {
  return (
    process.env.EMAIL_FROM ||
    process.env.RESEND_FROM ||
    'SADI Learning Hub <onboarding@resend.dev>'
  );
}

async function sendViaResend(input: SendMailInput): Promise<SendMailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { success: false, error: 'RESEND_API_KEY not configured' };

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress(),
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      success: false,
      provider: 'resend',
      error: data?.message || data?.error || `Resend HTTP ${res.status}`,
    };
  }

  return { success: true, provider: 'resend', id: data?.id };
}

async function sendViaSmtp(input: SendMailInput): Promise<SendMailResult> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    return { success: false, error: 'SMTP not configured' };
  }

  try {
    // Dynamic import so builds work without nodemailer installed until needed
    const nodemailer = await import('nodemailer');
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    const info = await transporter.sendMail({
      from: fromAddress(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });

    return { success: true, provider: 'smtp', id: info.messageId };
  } catch (err: any) {
    return { success: false, provider: 'smtp', error: err?.message || 'SMTP send failed' };
  }
}

export async function sendMail(input: SendMailInput): Promise<SendMailResult> {
  if (process.env.RESEND_API_KEY) {
    const resend = await sendViaResend(input);
    if (resend.success) return resend;
    console.warn('[mail] Resend failed:', resend.error);
  }

  if (process.env.SMTP_HOST) {
    const smtp = await sendViaSmtp(input);
    if (smtp.success) return smtp;
    console.warn('[mail] SMTP failed:', smtp.error);
  }

  // Development / missing provider — log so registration still succeeds
  console.log('[mail:log]', {
    to: input.to,
    subject: input.subject,
    text: input.text,
  });

  return {
    success: Boolean(process.env.MAIL_LOG_AS_SUCCESS === 'true' || process.env.NODE_ENV !== 'production'),
    provider: 'log',
    id: `log-${Date.now()}`,
    error:
      process.env.NODE_ENV === 'production'
        ? 'No email provider configured (set RESEND_API_KEY or SMTP_*). Credentials logged server-side only.'
        : undefined,
  };
}

export function generateDelegatePassword(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = 'SADI-';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export async function sendDelegateWelcomeEmail(input: {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
  loginUrl?: string;
}) {
  const loginUrl =
    input.loginUrl ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    'https://lms-orpin-omega.vercel.app/login';

  const name = `${input.firstName} ${input.lastName}`.trim() || 'Delegate';
  const subject = 'Your SADI Learning Hub login details';
  const text = [
    `Dear ${name},`,
    '',
    'Welcome to the Southern Africa Development Institute (SADI) Learning Hub.',
    'Your delegate account has been created. Please keep these login details safe:',
    '',
    `Email: ${input.email}`,
    `Temporary password: ${input.password}`,
    '',
    `Sign in: ${loginUrl}`,
    '',
    'We recommend changing your password after your first login.',
    '',
    'Regards,',
    'SADI Learning Hub',
    'Southern Africa Development Institute',
  ].join('\n');

  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;color:#1A2238;line-height:1.5">
    <div style="background:#2B3960;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
      <h1 style="margin:0;font-size:20px">SADI Learning Hub</h1>
      <p style="margin:6px 0 0;opacity:.9;font-size:13px">Southern Africa Development Institute</p>
    </div>
    <div style="border:1px solid #D5E0DA;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#FBFDFA">
      <p>Dear <strong>${escapeHtml(name)}</strong>,</p>
      <p>Your delegate account has been created. Use the details below to sign in:</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
        <tr>
          <td style="padding:10px 12px;background:#F4F7F5;border:1px solid #D5E0DA;width:140px"><strong>Email</strong></td>
          <td style="padding:10px 12px;border:1px solid #D5E0DA">${escapeHtml(input.email)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;background:#F4F7F5;border:1px solid #D5E0DA"><strong>Password</strong></td>
          <td style="padding:10px 12px;border:1px solid #D5E0DA;font-family:Consolas,monospace;font-size:15px;letter-spacing:.02em">${escapeHtml(input.password)}</td>
        </tr>
      </table>
      <p style="margin:20px 0">
        <a href="${escapeHtml(loginUrl)}" style="display:inline-block;background:#2B3960;color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:700;font-size:14px">
          Sign in to Learning Hub
        </a>
      </p>
      <p style="font-size:12px;color:#5A6B7D">For security, please change this password after your first login.</p>
    </div>
  </div>`;

  return sendMail({ to: input.email, subject, html, text });
}

function formatMoney(currency: string, amount: number) {
  return `${currency} ${Number(amount || 0).toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Tax invoice + payment receipt emailed to the paying delegate. */
export async function sendInvoiceAndReceiptEmail(input: {
  email: string;
  delegateName: string;
  billedToName: string;
  sponsorshipType: 'ORGANISATION' | 'SELF';
  organisationName?: string | null;
  courseCode: string;
  courseTitle: string;
  invoiceNumber: string;
  receiptNumber: string;
  registrationNumber: string;
  paymentMethod: string;
  transactionRef: string;
  currency: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  issuedAt: Date;
}) {
  const when = input.issuedAt.toLocaleString('en-ZA', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const isOrg = input.sponsorshipType === 'ORGANISATION' && input.organisationName;
  const sponsorshipLabel = isOrg
    ? `Organisation-sponsored (${input.organisationName})`
    : `Self-sponsored (${input.delegateName})`;
  const subject = `SADI Invoice ${input.invoiceNumber} & Receipt ${input.receiptNumber}`;
  const text = [
    `Dear ${input.delegateName},`,
    '',
    'Thank you for your payment. Your enrolment is confirmed.',
    '',
    `Date: ${when}`,
    `Course enrolled: ${input.courseCode} — ${input.courseTitle}`,
    `Delegate name: ${input.delegateName}`,
    `Sponsorship: ${sponsorshipLabel}`,
    `Billed to: ${input.billedToName}`,
    `Registration: ${input.registrationNumber}`,
    `Invoice: ${input.invoiceNumber}`,
    `Receipt: ${input.receiptNumber}`,
    `Payment method: ${input.paymentMethod}`,
    `Transaction: ${input.transactionRef}`,
    '',
    `Subtotal: ${formatMoney(input.currency, input.subtotal)}`,
    `VAT (15%): ${formatMoney(input.currency, input.taxAmount)}`,
    `Total paid: ${formatMoney(input.currency, input.totalAmount)}`,
    '',
    'This email is your official SADI tax invoice and payment receipt.',
    '',
    'Southern Africa Development Institute (CIPC 2011/070892/23)',
  ].join('\n');

  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;color:#1A2238;line-height:1.5">
    <div style="background:#2B3960;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
      <h1 style="margin:0;font-size:20px">SADI Invoice & Receipt</h1>
      <p style="margin:6px 0 0;opacity:.9;font-size:13px">Southern Africa Development Institute</p>
    </div>
    <div style="border:1px solid #D5E0DA;border-top:none;padding:24px;background:#FBFDFA">
      <p>Dear <strong>${escapeHtml(input.delegateName)}</strong>,</p>
      <p>Thank you for your payment. Your enrolment is confirmed and recorded.</p>

      <h2 style="font-size:15px;margin:20px 0 8px;color:#2B3960">ENROLMENT DETAILS</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px">
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5;width:40%"><strong>Date</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(when)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Course enrolled</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.courseCode)} — ${escapeHtml(input.courseTitle)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Delegate name</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.delegateName)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Sponsorship</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(sponsorshipLabel)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Billed to</strong></td><td style="padding:8px;border:1px solid #D5E0DA;font-weight:700">${escapeHtml(input.billedToName)}</td></tr>
      </table>

      <h2 style="font-size:15px;margin:20px 0 8px;color:#2B3960">TAX INVOICE</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px">
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5;width:40%"><strong>Invoice No.</strong></td><td style="padding:8px;border:1px solid #D5E0DA;font-family:monospace">${escapeHtml(input.invoiceNumber)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Registration</strong></td><td style="padding:8px;border:1px solid #D5E0DA;font-family:monospace">${escapeHtml(input.registrationNumber)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Invoice date</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(when)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Billed to</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.billedToName)}${isOrg ? ` <span style="color:#5A6B7D">(organisation)</span>` : ` <span style="color:#5A6B7D">(self-sponsored delegate)</span>`}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Delegate attending</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.delegateName)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Course enrolled</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.courseCode)} — ${escapeHtml(input.courseTitle)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Subtotal</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(formatMoney(input.currency, input.subtotal))}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>VAT (15%)</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(formatMoney(input.currency, input.taxAmount))}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Total</strong></td><td style="padding:8px;border:1px solid #D5E0DA;font-weight:700">${escapeHtml(formatMoney(input.currency, input.totalAmount))}</td></tr>
      </table>

      <h2 style="font-size:15px;margin:20px 0 8px;color:#5A9F7C">PAYMENT RECEIPT</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5;width:40%"><strong>Receipt No.</strong></td><td style="padding:8px;border:1px solid #D5E0DA;font-family:monospace">${escapeHtml(input.receiptNumber)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Receipt date</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(when)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Received from</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.billedToName)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>For course</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.courseCode)} — ${escapeHtml(input.courseTitle)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Delegate</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.delegateName)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Amount paid</strong></td><td style="padding:8px;border:1px solid #D5E0DA;font-weight:700;color:#5A9F7C">${escapeHtml(formatMoney(input.currency, input.totalAmount))}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Method</strong></td><td style="padding:8px;border:1px solid #D5E0DA">${escapeHtml(input.paymentMethod)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Transaction</strong></td><td style="padding:8px;border:1px solid #D5E0DA;font-family:monospace">${escapeHtml(input.transactionRef)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #D5E0DA;background:#F4F7F5"><strong>Status</strong></td><td style="padding:8px;border:1px solid #D5E0DA">PAID / COMPLETED</td></tr>
      </table>
      <p style="font-size:12px;color:#5A6B7D;margin-top:18px">Keep this email as your official SADI tax invoice and payment receipt.</p>
    </div>
    <div style="padding:14px 24px;font-size:11px;color:#5A6B7D;border:1px solid #D5E0DA;border-top:none;border-radius:0 0 12px 12px;background:#fff">
      Southern Africa Development Institute · CIPC Reg 2011/070892/23
    </div>
  </div>`;

  return sendMail({ to: input.email, subject, html, text });
}

/** Invoice for an order that has not been paid yet. */
export async function sendPendingInvoiceEmail(input: {
  email: string;
  delegateName: string;
  billedToName: string;
  courseCode: string;
  courseTitle: string;
  invoiceNumber: string;
  currency: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  dueDate: Date;
}) {
  const due = input.dueDate.toLocaleDateString('en-ZA', { day: '2-digit', month: 'long', year: 'numeric' });
  // Bank or payment-link details come from the environment so they are never hard-coded.
  const howToPay =
    process.env.PAYMENT_INSTRUCTIONS ||
    'Reply to this email or contact info@saditraining.com for payment details, quoting the invoice number.';
  const rows: [string, string][] = [
    ['Invoice', input.invoiceNumber],
    ['Billed to', input.billedToName],
    ['Delegate', input.delegateName],
    ['Course', `${input.courseCode} — ${input.courseTitle}`],
    ['Subtotal', formatMoney(input.currency, input.subtotal)],
    ['VAT (15%)', formatMoney(input.currency, input.taxAmount)],
    ['Total due', formatMoney(input.currency, input.totalAmount)],
    ['Pay by', due],
  ];
  const text = [
    `Dear ${input.delegateName},`,
    '',
    'Thank you for your order. Your course opens as soon as we confirm your payment.',
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    'How to pay:',
    howToPay,
    '',
    'Southern Africa Development Institute (CIPC 2011/070892/23)',
  ].join('\n');
  const cell = 'padding:8px;border:1px solid #D5E0DA';
  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;color:#1A2238;line-height:1.5">
    <div style="background:#2B3960;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
      <h1 style="margin:0;font-size:20px">SADI invoice ${escapeHtml(input.invoiceNumber)}</h1>
    </div>
    <div style="border:1px solid #D5E0DA;border-top:none;padding:24px;background:#FBFDFA">
      <p>Dear <strong>${escapeHtml(input.delegateName)}</strong>,</p>
      <p>Thank you for your order. Your course opens as soon as we confirm your payment.</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        ${rows
          .map(
            ([k, v]) =>
              `<tr><td style="${cell};background:#F4F7F5;width:35%"><strong>${escapeHtml(k)}</strong></td><td style="${cell}">${escapeHtml(v)}</td></tr>`
          )
          .join('')}
      </table>
      <h2 style="font-size:15px;margin:20px 0 8px;color:#2B3960">How to pay</h2>
      <p style="white-space:pre-line">${escapeHtml(howToPay)}</p>
    </div>
  </div>`;
  return sendMail({ to: input.email, subject: `SADI invoice ${input.invoiceNumber}: payment needed`, html, text });
}

/** Notify super admin / finance that a paid enrolment was recorded. */
export async function sendAdminEnrolmentNotice(input: {
  delegateName: string;
  delegateEmail: string;
  billedToName: string;
  sponsorshipType: 'ORGANISATION' | 'SELF';
  organisationName?: string | null;
  courseCode: string;
  courseTitle: string;
  invoiceNumber: string;
  receiptNumber: string;
  registrationNumber: string;
  paymentMethod: string;
  currency: string;
  totalAmount: number;
  issuedAt: Date;
}) {
  const adminInbox =
    process.env.ADMIN_NOTIFY_EMAIL ||
    process.env.SADI_ADMIN_EMAIL ||
    process.env.EMAIL_FROM?.match(/<([^>]+)>/)?.[1] ||
    'admin@saditraining.com';

  const when = input.issuedAt.toLocaleString('en-ZA', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const sponsorshipLabel =
    input.sponsorshipType === 'ORGANISATION' && input.organisationName
      ? `Organisation-sponsored (${input.organisationName})`
      : `Self-sponsored (${input.delegateName})`;
  const subject = `New paid enrolment · ${input.courseCode} · ${input.delegateEmail}`;
  const text = [
    'A paid enrolment has been recorded in the SADI Learning Hub.',
    '',
    `Date: ${when}`,
    `Delegate: ${input.delegateName} <${input.delegateEmail}>`,
    `Sponsorship: ${sponsorshipLabel}`,
    `Billed to: ${input.billedToName}`,
    `Course: ${input.courseCode} — ${input.courseTitle}`,
    `Registration: ${input.registrationNumber}`,
    `Invoice: ${input.invoiceNumber}`,
    `Receipt: ${input.receiptNumber}`,
    `Amount: ${formatMoney(input.currency, input.totalAmount)}`,
    `Method: ${input.paymentMethod}`,
    '',
    'View in Admin → Enrolments / Payments.',
  ].join('\n');

  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;color:#1A2238">
    <h2 style="color:#2B3960;margin-bottom:8px">New paid enrolment</h2>
    <p style="font-size:14px">A delegate payment and enrolment were recorded for admin review.</p>
    <ul style="font-size:13px;line-height:1.7">
      <li><strong>Date:</strong> ${escapeHtml(when)}</li>
      <li><strong>Delegate:</strong> ${escapeHtml(input.delegateName)} (${escapeHtml(input.delegateEmail)})</li>
      <li><strong>Sponsorship:</strong> ${escapeHtml(sponsorshipLabel)}</li>
      <li><strong>Billed to:</strong> ${escapeHtml(input.billedToName)}</li>
      <li><strong>Course:</strong> ${escapeHtml(input.courseCode)} — ${escapeHtml(input.courseTitle)}</li>
      <li><strong>Invoice:</strong> ${escapeHtml(input.invoiceNumber)}</li>
      <li><strong>Receipt:</strong> ${escapeHtml(input.receiptNumber)}</li>
      <li><strong>Amount:</strong> ${escapeHtml(formatMoney(input.currency, input.totalAmount))}</li>
    </ul>
  </div>`;

  return sendMail({ to: adminInbox, subject, html, text });
}

function escapeHtml(value: string) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
