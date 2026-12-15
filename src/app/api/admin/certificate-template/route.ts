import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { certificateLayoutSchema } from '@/lib/certificate-layout';
import { certificateVerificationUrl, renderCertificatePdf } from '@/lib/certificate-pdf';
import { prisma, runSerializable } from '@/lib/prisma';
import { hasRole } from '@/lib/rbac';

const newestFirst = [{ createdAt: 'desc' }, { id: 'desc' }] as const;
const maxUpload = 4_000_000;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !hasRole(user, ['PROGRAMME_DIRECTOR'])) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (Number(request.headers.get('content-length')) > maxUpload) {
    return NextResponse.json({ error: 'Files must total under 4 MB.' }, { status: 413 });
  }

  let form: FormData;
  let rawLayout: unknown;
  try {
    form = await request.formData();
    rawLayout = JSON.parse(String(form.get('layout')));
  } catch {
    return NextResponse.json({ error: 'Invalid certificate template form.' }, { status: 400 });
  }
  const layout = certificateLayoutSchema.safeParse(rawLayout);
  const name = String(form.get('name') ?? '').trim();
  const mode = form.get('mode');
  if (!layout.success || !name || name.length > 100 || (mode !== 'preview' && mode !== 'save')) {
    return NextResponse.json({ error: 'Provide a template name and valid positions within the page.' }, { status: 400 });
  }

  try {
    const active = await prisma.certificateTemplate.findFirst({ orderBy: [...newestFirst] });
    const expectedId = String(form.get('activeId') ?? '');
    if ((active?.id ?? '') !== expectedId) {
      return NextResponse.json({ error: 'The active template changed. Reload this page before continuing.' }, { status: 409 });
    }

    const uploads = (['pdf', 'director', 'administration', 'font'] as const).map((field) => {
      const file = form.get(field);
      return [field, typeof file === 'object' && file?.size ? file : null] as const;
    });
    if (uploads.reduce((sum, [, file]) => sum + (file?.size || 0), 0) > maxUpload - 20_000) {
      return NextResponse.json({ error: 'Files must total under 4 MB.' }, { status: 413 });
    }
    const files = Object.fromEntries(await Promise.all(uploads.map(async ([field, file]) =>
      [field, file ? Buffer.from(await file.arrayBuffer()) : null] as const)));
    const pdf = files.pdf || active?.pdf;
    const director = files.director || active?.director;
    const administration = files.administration || active?.administration;
    const font = files.font || (form.get('defaultFont') === 'on' ? null : active?.font) || null;
    if (!pdf || !director || !administration) {
      return NextResponse.json({ error: 'Upload a PDF and both signature images.' }, { status: 400 });
    }

    const template = { name, pdf, director, administration, font, layout: layout.data };
    let preview: Uint8Array;
    try {
      preview = await renderCertificatePdf(template, {
        learnerName: 'Sample Learner',
        courseTitle: 'Executive Leadership and Strategic Management',
        issueDate: new Date(),
        certificateNumber: 'SADI-CERT-2026-PREVIEW1234567890PREVIEW123456789',
        qrVerificationUrl: certificateVerificationUrl('PREVIEW-NOT-VALID'),
      });
    } catch (error) {
      if (error instanceof Error && /^(Upload|Export|Use|Both|Increase|The certificate font|Certificate text)/.test(error.message)) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ error: 'Could not render the files. Use a valid single-page PDF, PNG/JPEG signatures, and a TTF or OTF font.' }, { status: 400 });
    }

    if (mode === 'preview') {
      return new NextResponse(Buffer.from(preview), {
        headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
      });
    }

    const saved = await runSerializable(async (tx) => {
      const latest = await tx.certificateTemplate.findFirst({ orderBy: [...newestFirst], select: { id: true } });
      if ((latest?.id ?? '') !== expectedId) return null;
      const version = await tx.certificateTemplate.create({ data: template, select: { id: true } });
      await tx.auditLog.create({
        data: {
          actorId: user.userId, actorEmail: user.email, action: 'CERTIFICATE_TEMPLATE_ACTIVATED',
          entityType: 'CERTIFICATE_TEMPLATE', entityId: version.id, details: name,
        },
      });
      return version;
    });
    if (!saved) return NextResponse.json({ error: 'The active template changed. Reload and try again.' }, { status: 409 });
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    console.error('Certificate template update failed:', error);
    return NextResponse.json({ error: 'The template could not be saved or previewed.' }, { status: 500 });
  }
}
