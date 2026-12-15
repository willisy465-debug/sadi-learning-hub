import { z } from 'zod';

const box = z.object({
  x: z.number().min(0).max(99),
  y: z.number().min(0).max(99),
  width: z.number().min(1).max(100),
  height: z.number().min(1).max(100),
});
const text = box.extend({
  size: z.number().min(6).max(120),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  align: z.enum(['left', 'center', 'right']),
});

export const certificateLayoutSchema = z.object({
  learnerName: text,
  courseTitle: text,
  date: text,
  number: text,
  director: box,
  administration: box,
  qr: box,
}).superRefine((layout, context) => {
  for (const [field, { x, y, width, height }] of Object.entries(layout)) {
    if (x + width > 100 || y + height > 100) {
      context.addIssue({ code: 'custom', path: [field], message: 'Keep each field inside the page.' });
    }
  }
});

export type CertificateLayout = z.infer<typeof certificateLayoutSchema>;
export type CertificateTextBox = z.infer<typeof text>;

const color = '#202B42';
export const defaultCertificateLayout: CertificateLayout = {
  learnerName: { x: 10, y: 38, width: 80, height: 11, size: 36, color, align: 'center' },
  courseTitle: { x: 12, y: 51, width: 76, height: 15, size: 24, color, align: 'center' },
  date: { x: 32, y: 67, width: 36, height: 6, size: 13, color, align: 'center' },
  number: { x: 23, y: 91, width: 54, height: 6, size: 10, color, align: 'center' },
  director: { x: 13, y: 74, width: 24, height: 11 },
  administration: { x: 60, y: 74, width: 24, height: 11 },
  qr: { x: 86, y: 78, width: 11, height: 18 },
};

export const certificateFields = [
  ['learnerName', 'Learner name'],
  ['courseTitle', 'Course title'],
  ['date', 'Issue date'],
  ['number', 'Certificate number'],
  ['director', 'Director signature'],
  ['administration', 'Head of Administration signature'],
  ['qr', 'Verification QR'],
] as const;
