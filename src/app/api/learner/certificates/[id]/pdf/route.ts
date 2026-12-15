import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { certificateVerificationUrl, renderCertificatePdf } from '@/lib/certificate-pdf';
import { prisma } from '@/lib/prisma';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Sign in to download your certificate.' }, { status: 401 });

  try {
    const certificate = await prisma.certificate.findFirst({
      where: {
        id: params.id, userId: user.userId, status: 'VALID',
        OR: [{ expiryDate: null }, { expiryDate: { gt: new Date() } }],
      },
      include: { template: true },
    });
    if (!certificate) return NextResponse.json({ error: 'Certificate not found or no longer valid.' }, { status: 404 });

    // Certificates issued before templates existed use the first approved design.
    const template = certificate.template || await prisma.certificateTemplate.findFirst({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    if (!template) return NextResponse.json({ error: 'The certificate template has not been activated yet.' }, { status: 404 });

    const pdf = await renderCertificatePdf(template, {
      ...certificate,
      qrVerificationUrl: certificateVerificationUrl(certificate.verificationCode),
    });
    const filename = certificate.certificateNumber.replace(/[^A-Z0-9-]/gi, '-');
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}.pdf"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Certificate PDF generation failed:', error);
    return NextResponse.json({ error: 'Could not create the PDF. Contact SADI support if this persists.' }, { status: 500 });
  }
}
