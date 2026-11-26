import { logAuditEvent } from '@/lib/auth';
import { sendMail } from '@/lib/mail';

export interface NotificationPayload {
  recipientEmail: string;
  recipientName: string;
  subject: string;
  template: 'ENROLMENT_CONFIRMED' | 'CERTIFICATE_ISSUED' | 'INVOICE_GENERATED' | 'EXAM_PASSED' | 'ACCOUNT_WELCOME';
  data: Record<string, any>;
}

export async function sendInstitutionalNotification(payload: NotificationPayload) {
  try {
    const text =
      payload.data?.text ||
      `${payload.subject}\n\nDear ${payload.recipientName},\n\n${JSON.stringify(payload.data, null, 2)}\n\nSADI Learning Hub`;
    const html =
      payload.data?.html ||
      `<p>Dear ${payload.recipientName},</p><p>${payload.subject}</p><pre>${JSON.stringify(payload.data, null, 2)}</pre>`;

    const result = await sendMail({
      to: payload.recipientEmail,
      subject: payload.subject,
      text,
      html,
    });

    await logAuditEvent(
      'SYSTEM_NOTIFICATION_DISPATCH',
      'EMAIL_NOTIFICATION',
      'NOTIFICATION',
      `${result.success ? 'Sent' : 'Failed'} ${payload.template} to ${payload.recipientEmail}: "${payload.subject}"`
    );

    return {
      success: result.success,
      messageId: result.id || `SADI-MSG-${Date.now()}`,
      timestamp: new Date().toISOString(),
      error: result.error,
    };
  } catch (error) {
    console.error('Notification dispatch error:', error);
    return { success: false, error: 'Failed to send notification' };
  }
}
